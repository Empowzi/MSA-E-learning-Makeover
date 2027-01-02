// ==UserScript==
// @name         MSA E-learning Makeover
// @icon         https://msa.edu.eg/msauniversity/wp-content/uploads/2026/03/MSA-Logo-1.png
// @author       Empowzi
// @license      Copyright 2026 Empowzi. All rights reserved.
// @namespace    https://tampermonkey.net/
// @version      9.0
// @description  Beige and brown look with light and dark mode, subject photos on course cards, deadline panel on My courses, auto login, plus pop-ups on any website for new MSA announcements and upcoming deadlines
// @match        *://*/*
// @noframes
// @connect      e-learning.msa.edu.eg
// @connect      ntfy.sh
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_notification
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @grant        GM_addValueChangeListener
// @grant        GM_getResourceURL
// @resource     cp-phys2 https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/phys2.webp
// @resource     cp-phys1 https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/phys1.webp
// @resource     cp-mech1 https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/mech1.webp
// @resource     cp-mech2 https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/mech2.webp
// @resource     cp-chem https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/chem.webp
// @resource     cp-draw https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/draw.webp
// @resource     cp-eng201 https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/eng201.webp
// @resource     cp-calc1 https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/calc1.webp
// @resource     cp-calc2 https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/calc2.webp
// @resource     cp-workshop https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/workshop.webp
// @resource     cp-it https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/it.webp
// @resource     cp-eng101 https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/eng101.webp
// @resource     cp-history https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/history.webp
// @resource     cp-worldhist https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/worldhist.webp
// @resource     cp-critical https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/critical.webp
// @resource     cp-masscomm https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/masscomm.webp
// @resource     cp-opinion https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/opinion.webp
// @resource     cp-arthist https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/arthist.webp
// @resource     cp-design https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/design.webp
// @resource     cp-linalg https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/linalg.webp
// @resource     cp-psych https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/psych.webp
// @resource     cp-arabic https://raw.githubusercontent.com/Empowzi/MSA-E-learning-Makeover/main/images/arabic.webp
// @run-at       document-start
// @downloadURL https://update.greasyfork.org/scripts/603137/MSA%20E-learning%20Makeover.user.js
// @updateURL https://update.greasyfork.org/scripts/603137/MSA%20E-learning%20Makeover.meta.js
// ==/UserScript==

/*
 * MSA E-learning Makeover
 * Copyright 2026 Empowzi. All rights reserved.
 * You may install and use this script for personal use.
 * Copying, modifying, or republishing it without permission is not allowed.
 */

(function () {
  'use strict';

  const LOG = (...a) => console.log('[CleanUI]', ...a);
  const isMoodle = () =>
    location.hostname === 'e-learning.msa.edu.eg' && document.body && (/moodle/i.test(document.body.className + document.body.id) ||
    document.querySelector('a[href*="course/view.php"], [data-region="drawer"], #page-wrapper, body[id^="page-"]'));
  /* =====================================================
     DEADLINES (shared by the panel and the notifier)
     Moodle's own list of work you still have to do (assignments, quizzes...), in one request.
     An item leaves this list by itself once you submit it.
  ===================================================== */
  const DEADLINE_METHOD = 'core_calendar_get_action_events_by_timesort';
  const deadlineBody = () => JSON.stringify([{ index: 0, methodname: DEADLINE_METHOD,
    args: { timesortfrom: Math.floor(Date.now() / 1000) - 7 * 86400, limitnum: 50, limittononsuspendedevents: true } }]);
  const ajaxPath = (sesskey, method) => `/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=${method}`;
  // Moodle's "in progress" filter drops a course the moment its end date passes, so ask for all and only skip long-finished ones
  const isCurrent = (c) => !c.enddate || c.enddate * 1000 > Date.now() - 60 * 864e5;
  const plain = (h) => (new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim();
  function parseDeadlines(json) {
    const a = json && json[0];
    if (!a || a.error || !a.data || !Array.isArray(a.data.events)) throw new Error('deadline list not available');
    return a.data.events
      .filter((e) => e.timesort && e.eventtype !== 'gradingdue')
      .map((e) => ({
        id: String(e.id),
        name: plain(e.activityname || e.name).replace(/\s+(is due|closes)$/i, ''),
        subject: plain((e.course && (e.course.fullname || e.course.shortname)) || ''),
        ts: e.timesort * 1000,
        href: e.url || (e.action && e.action.url) || '',
        status: null,
      }))
      .sort((x, y) => x.ts - y.ts);
  }

  /* =====================================================
     THEME: beige and brown, light and dark
     Every colour lives here. Pages, pop-ups and the login messages all use these names.
  ===================================================== */
  const LIGHT = `
    --cp-page:#e8d7ba; --cp-card:#fbf5e9; --cp-raise:#f3e8d5; --cp-line:#d6c3a4; --cp-ink:#35241a; --cp-soft:#654d3c;
    --cp-brand:#7a4b2a; --cp-brand-hi:#653b1f; --cp-on-brand:#fffaf2; --cp-link:#7a4b2a; --cp-fill:#7a4b2a;
    --cp-late:#a51f18; --cp-hot:#744900; --cp-ok:#2a5f38; --cp-near:#7a4b2a; --cp-far:#654d3c;
    --cp-late-bg:#b3261e; --cp-hot-bg:#f0b431; --cp-on-hot:#2b1a08; --cp-near-bg:#e2d0b4; --cp-ok-bg:#2f6a3e;
    --cp-bad:#f6ddd5; --cp-warn:#f8e8c0; --cp-good:#e4ebd5;
    --cp-mark-hot:#d99a0b; --cp-mark-near:#a9713f; --cp-mark-far:#b9a58a; --cp-edge:#8f7763; --cp-shadow:74,50,30;
    --cp-lift:0 1px 2px rgba(74,50,30,.22), 0 4px 8px rgba(74,50,30,.18), 0 12px 20px rgba(74,50,30,.24), 0 26px 46px rgba(74,50,30,.36);
    --cp-pop:0 1px 2px rgba(74,50,30,.24), 0 4px 7px rgba(74,50,30,.2), 0 9px 18px rgba(74,50,30,.24);`;
  const DARK = `
    --cp-page:#1f1612; --cp-card:#2c211b; --cp-raise:#382b23; --cp-line:#4f3e33; --cp-ink:#f4e9da; --cp-soft:#c6b09b;
    --cp-brand:#dcab74; --cp-brand-hi:#e9bf8e; --cp-on-brand:#2a1a0f; --cp-link:#e2b27c; --cp-fill:#85552f;
    --cp-late:#ff9d92; --cp-hot:#ffc85c; --cp-ok:#9fd0a6; --cp-near:#dcab74; --cp-far:#c6b09b;
    --cp-late-bg:#bf372d; --cp-hot-bg:#f0b431; --cp-on-hot:#2b1a08; --cp-near-bg:#54402f; --cp-ok-bg:#387547;
    --cp-bad:#4d2620; --cp-warn:#46361a; --cp-good:#2c3a29;
    --cp-mark-hot:#f0b431; --cp-mark-near:#dcab74; --cp-mark-far:#8f7763; --cp-edge:#8f7763; --cp-shadow:0,0,0;
    --cp-lift:0 0 0 1px rgba(255,255,255,.3), 0 2px 6px rgba(255,255,255,.2), 0 8px 20px rgba(255,255,255,.16), 0 18px 48px rgba(255,255,255,.2);
    --cp-pop:0 0 0 1px rgba(255,255,255,.26), 0 2px 5px rgba(255,255,255,.2), 0 5px 18px rgba(255,255,255,.24);`;
  const DARK_KEY = 'msa_dark';                  // the e-learning site's choice, shared so pop-ups on other sites match it
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const NUM = 'Bahnschrift, "DIN Alternate", "Avenir Next Condensed", "Roboto Condensed", system-ui, sans-serif';
  const isDarkSite = () => { try { return localStorage.getItem('cp-dark-mode') !== '0'; } catch (e) { return true; } };      // dark by default

  /* The site's own stylesheet with its fixed colours swapped for the theme's. Made from the MSA site's CSS (Moodle 5, Boost);
     a rule that stops matching after a site update only means that one thing keeps the site's own colour. */
  const SITE_COLOURS = `
        form.mform fieldset#id_previewareaheader .group1{background-color:var(--cp-card)}
        form.mform fieldset#id_previewareaheader .group2{background-color:var(--cp-fill)}
        form.mform fieldset#id_previewareaheader .group3{background-color:var(--cp-line)}
        form.mform fieldset#id_previewareaheader .group5{background-color:var(--cp-fill)}
        form.mform fieldset#id_previewareaheader div.markertexts span.markertext{background-color:var(--cp-card);color:var(--cp-ink)}
        .que.ddwtos span.incorrect{background-color:var(--cp-bad)}
        .que.ddwtos span.correct{background-color:var(--cp-good)}
        .que.ddwtos .group1{background-color:var(--cp-card)}
        .que.ddwtos .group2{background-color:var(--cp-line)}
        .que.ddwtos .group3,.que.ddwtos .group5{background-color:var(--cp-fill)}
        .que.essay .qtype_essay_response.readonly,.que.ordering .sortablelist li{background-color:var(--cp-card)}
        .que.ordering .sortablelist.notactive li.correct,.que.ordering .sortablelist.notactive li.partial66{background-color:var(--cp-good)}
        .que.ordering .sortablelist.notactive li.partial33{background-color:var(--cp-warn)}
        .que.ordering .sortablelist.notactive li.partial00,.que.ordering .sortablelist.notactive li.incorrect{background-color:var(--cp-bad)}
        .path-mod-assign td.submissionstatus,.path-mod-assign div.submissionstatus,.path-mod-assign a:link.submissionstatus{color:var(--cp-ink);background-color:var(--cp-raise)}
        .path-mod-assign td.submissionstatusdraft,.path-mod-assign div.submissionstatusdraft,.path-mod-assign a:link.submissionstatusdraft{color:var(--cp-ink);background-color:var(--cp-warn)}
        .path-mod-assign td.submissionstatussubmitted,.path-mod-assign div.submissionstatussubmitted,.path-mod-assign a:link.submissionstatussubmitted{color:var(--cp-ink);background-color:var(--cp-good)}
        .path-mod-assign td.submissionlocked,.path-mod-assign div.submissionlocked{color:var(--cp-ink);background-color:var(--cp-warn)}
        .path-mod-assign td.submissionreopened,.path-mod-assign div.submissionreopened{color:var(--cp-ink);background-color:var(--cp-raise)}
        .path-mod-assign td.submissiongraded,.path-mod-assign div.submissiongraded{color:var(--cp-ink);background-color:var(--cp-good)}
        .path-mod-assign td.submissionnotgraded,.path-mod-assign div.submissionnotgraded{color:var(--cp-ink)}
        .path-mod-assign td.latesubmission,.path-mod-assign a:link.latesubmission,.path-mod-assign div.latesubmission{color:var(--cp-ink);background-color:var(--cp-bad)}
        .path-mod-assign td.earlysubmission,.path-mod-assign div.earlysubmission{color:var(--cp-ink);background-color:var(--cp-good)}
        .path-mod-assign td.gradingreminder,.path-mod-assign div.gradingreminder{color:var(--cp-ink);background-color:var(--cp-bad)}
        .path-mod-assign .previousfeedbackwarning{color:var(--cp-late)}
        .path-mod-assign .submissionhistory .cell{background-color:var(--cp-line)}
        .path-mod-assign [data-region="configure-filters"]{background-color:var(--cp-card)}
        .path-mod-assign [data-region="configure-filters"]::after{border-bottom-color:var(--cp-line)}
        .path-mod-assign [data-region="grading-navigation-panel"]{border-bottom:1px solid var(--cp-line)}
        .path-mod-assign [data-region="review-panel"] [data-region="review-panel-toggle"]{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .path-mod-assign [data-region="review-panel"] .pageheader{border-right:1px solid var(--cp-line)}
        .path-mod-assign [data-region="review-panel"] .drawingregion{border-color:var(--cp-line)}
        .path-mod-assign .overdue,.path-mod-assign .overduesubmission{color:var(--cp-late)}
        .path-mod-assign [data-region="grade-actions-panel"]{border-top:1px solid var(--cp-line)}
        .path-mod-assign [data-region="overlay"]{background-color:var(--cp-line)}
        .path-mod-assign [data-region="assignment-info"]{border-bottom:1px solid var(--cp-line)}
        .path-mod-assign [data-region="review-panel"] [data-region="review-panel-toggle"]{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .path-mod-attendance table.userinfobox{border:1px solid var(--cp-line)}
        .path-mod-attendance table.userinfobox td.left,.path-mod-attendance table.allsessions tr.grouper td{background-color:var(--cp-raise)}
        .path-mod-attendance .remarkholder .remarkcontent{background-color:var(--cp-card);border:1px solid var(--cp-line)}
        .path-mod-attendance .attendancestatus-E{color:var(--cp-link)}
        .path-mod-attendance .attreport .contrast{background-color:var(--cp-raise)}
        #page-mod-attendance-report .attendancereporttable .headcol,#page-mod-attendance-report .attendancereporttable tr:first-of-type th,#page-mod-attendance-manage .attsessions_manage_table tr:first-of-type th,#page-mod-attendance-preferences #preferencesform tr:first-of-type th,#page-mod-attendance-index tr:first-of-type th,#page-mod-attendance-report .attendancereporttable tr:nth-of-type(2) th,#page-mod-attendance-report .attendancereporttable tbody tr,#page-mod-attendance-manage .attsessions_manage_table tbody tr,#page-mod-attendance-preferences #preferencesform tbody tr,#page-mod-attendance-index tbody tr{background-color:var(--cp-card)}
        #page-mod-attendance-report .attendancereporttable tbody tr:nth-of-type(odd),#page-mod-attendance-manage .attsessions_manage_table tbody tr:nth-of-type(odd),#page-mod-attendance-preferences #preferencesform tbody tr:nth-of-type(odd),#page-mod-attendance-index tbody tr:nth-of-type(odd){background-color:var(--cp-raise)}
        .path-mod-book .btn-previous,.path-mod-book .btn-next{background-color:var(--cp-line)}
        #page-mod-data-view .notapproved{background-color:var(--cp-warn);color:var(--cp-hot)}
        .presetsactions .dropdown-toggle,.presetsactions .dropdown-toggle:hover,.entriesactions .dropdown-toggle,.entriesactions .dropdown-toggle:hover{background-color:var(--cp-card)}
        .forumpost.unread .header,.path-course-view .unread,span.unread{background-color:var(--cp-warn)}
        .forumpost.unread .header{border-bottom:1px solid var(--cp-line)}
        .path-mod-forum :target>.forumpost:before{background-color:var(--cp-fill)}
        .path-mod-forum article .nav .nav-link+.nav-link{border-left:1px solid var(--cp-line)}
        #jazzquiz_responses_container,#jazzquiz_responded_container,#jazzquiz_info_container,#jazzquiz_side_container{border:1px solid var(--cp-line)}
        #jazzquiz_state{color:var(--cp-soft)}
        .merge-from,#jazzquiz_question_box .que .formulation,#jazzquiz_correct_answer_container .que .formulation{background-color:var(--cp-raise)}
        #jazzquiz_info_container{background-color:var(--cp-raise);border:1px solid var(--cp-line)}
        #categoryquestions thead{background-color:var(--cp-raise)}
        #choice-list{border-bottom:1px solid var(--cp-line)}
        #external-registration-container iframe,#contentframe,#page-mod-publication-view div#id_allfiles{border:1px solid var(--cp-line)}
        #page-mod-publication-view div#id_allfiles div.legend{background-color:var(--cp-card)}
        #page-mod-publication-mod select[name=importfrom] option[disabled]{color:var(--cp-soft)}
        td.selected{background-color:var(--cp-raise)}
        #page-mod-questionnaire-complete .message,#page-mod-questionnaire-complete .notifyproblem,#page-mod-questionnaire-preview .message,#page-mod-questionnaire-preview .notifyproblem,#page-mod-questionnaire-complete .thankbody,#page-mod-questionnaire-complete .thankhead{background-color:var(--cp-card)}
        .surveyPage,#page-mod-questionnaire-complete .c0,#page-mod-questionnaire-preview .c0,#page-mod-questionnaire-report .individual .c0,#page-mod-questionnaire-myreport .individual .c0,#page-mod-questionnaire-complete .raterow:hover,#page-mod-questionnaire-preview .raterow:hover,#page-mod-questionnaire-complete td.notanswered,#page-mod-questionnaire-preview td.notanswered,#page-mod-questionnaire-complete td.notcompleted,#page-mod-questionnaire-preview td.notcompleted,#page-mod-questionnaire-complete .c1,#page-mod-questionnaire-preview .c1,#page-mod-questionnaire-report .individual .c1,#page-mod-questionnaire-myreport .individual .c1{background-color:var(--cp-raise)}
        #page-mod-questionnaire-complete .questionnaire-progressbar{border:1px solid var(--cp-line)}
        #page-mod-questionnaire-complete .questionnaire-progressbar-progress{background-color:var(--cp-fill)}
        .qn-question,.respondentsnavbar,.qn-info,#page-mod-questionnaire-fbsections .c0,#page-mod-questionnaire-fbsections .c1{background-color:var(--cp-raise)}
        #page-mod-quiz-attempt .mod_quiz-blocked_question_warning .que .formulation,#page-mod-quiz-review .mod_quiz-blocked_question_warning .que .formulation{background-color:var(--cp-raise);border:1px solid var(--cp-line)}
        #page-mod-quiz-attempt #connection-ok,#page-mod-quiz-attempt #connection-error{color:var(--cp-ink)}
        #page-mod-quiz-attempt #connection-error{background-color:var(--cp-bad)}
        #page-mod-quiz-attempt #connection-ok{background-color:var(--cp-good)}
        .path-mod-quiz .qnbutton{border:1px solid var(--cp-line);background-color:var(--cp-line)}
        .path-mod-quiz .qnbutton.blocked,.path-mod-quiz .qnbutton.notyetanswered,.path-mod-quiz .qnbutton.requiresgrading,.path-mod-quiz .qnbutton.invalidanswer{background-color:var(--cp-card)}
        .path-mod-quiz .qnbutton.correct{background-color:var(--cp-good)}
        .path-mod-quiz .qnbutton.partiallycorrect{background-color:var(--cp-warn)}
        .path-mod-quiz .qnbutton.notanswered,.path-mod-quiz .qnbutton.incorrect{background-color:var(--cp-bad)}
        .path-mod-quiz .qnbutton.blocked{color:var(--cp-soft)}
        body.path-mod-quiz .gradedattempt,body.path-mod-quiz table tbody tr.gradedattempt>td,body.path-mod-quiz table tbody tr.gradedattempt>td.sticky-column{border-color:var(--cp-brand);background-color:var(--cp-raise)}
        table.quizreviewsummary th.cell,table.quizreviewsummary td.cell{background-color:var(--cp-raise)}
        #page-mod-quiz-report .dubious{background-color:var(--cp-bad)}
        #page-mod-quiz-report .highlight{border:1px solid var(--cp-brand);background-color:var(--cp-raise)}
        .path-mod-resource .resourcedetails,.resourcelinkdetails{color:var(--cp-ink)}
        .mod_turnitintooltwo span.dimmed{color:var(--cp-soft)}
        .mod_turnitintooltwo_listbar{background-color:var(--cp-card);border:1px solid var(--cp-line)}
        .mod_turnitintooltwo_listbar input,.mod_turnitintooltwo_listbar select{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .mod_turnitintooltwo_listbar .mod_turnitintooltwo_zip_downloads a.mod_turnitintooltwo_gmpdfzip_box:hover,.mod_turnitintooltwo_listbar .mod_turnitintooltwo_zip_downloads .mod_turnitintooltwo_dropdown-menu .mod_turnitintooltwo_origchecked_zip_open:hover{background-color:var(--cp-fill)}
        #mod_turnitintooltwo_course_browser_table,.mod_turnitintooltwo_submissions_data_table{border:1px solid var(--cp-line)}
        #mod_turnitintooltwo_course_browser_table .odd,.mod_turnitintooltwo_submissions_data_table .odd,#mod_turnitintooltwo_course_browser_table .odd .sorting_1,.mod_turnitintooltwo_submissions_data_table .odd .sorting_1{background-color:var(--cp-raise)!important}
        #mod_turnitintooltwo_course_browser_table .even,.mod_turnitintooltwo_submissions_data_table .even{background-color:var(--cp-card)!important}
        #mod_turnitintooltwo_course_browser_table .even .sorting_1,.mod_turnitintooltwo_submissions_data_table .even .sorting_1{background-color:var(--cp-raise)!important}
        #mod_turnitintooltwo_course_browser_table .late_submission,.mod_turnitintooltwo_submissions_data_table .late_submission{color:var(--cp-late)}
        .dataTables_paginate a{border:1px solid var(--cp-line)}
        .dataTables_paginate .current{background-color:var(--cp-raise)}
        .mod_turnitintooltwo .score_colour_0,.mod_turnitintooltwo .score_colour_10{background-color:var(--cp-fill)}
        .mod_turnitintooltwo_part_details{border:1px solid var(--cp-line)}
        .mod_turnitintooltwo_part_details tr{border-right:1px solid var(--cp-line)}
        .mod_turnitintooltwo_part_details th{border-bottom:1px solid var(--cp-line)}
        .mod_turnitintooltwo_part_details td{border:1px solid var(--cp-line)}
        .mod_turnitintooltwo_part_details .introduction,.mod_turnitintooltwo_part_details .peermark_instructions{border-bottom:1px solid var(--cp-line)}
        .mod_turnitintooltwo_peermark_details{border-top:1px solid var(--cp-line)}
        .mod_turnitintooltwo_quickmark_manager_launch,.mod_turnitintooltwo_rubric_manager_launch,.mod_turnitintooltwo_rubric_view_launch{color:var(--cp-link)!important}
        .mod_turnitintooltwo_eula{color:var(--cp-late)}
        noscript.mod_turnitintooltwo_eula_noscript{background-color:var(--cp-card)}
        .mod_turnitintooltwo_eula_warn{color:var(--cp-late)}
        #mod_turnitintooltwo_digital_receipt_box{background-color:var(--cp-card)}
        #mod_turnitintooltwo_upload_success{color:var(--cp-late)}
        .mod_turnitintooltwo .ui-widget-header{background-color:var(--cp-raise)!important}
        .mod_turnitintooltwo_unanonymise_form,.mod_turnitintooltwo_edit_course_end_date_form{background-color:var(--cp-card)}
        .gm-blue{color:var(--cp-link)!important}
        .green{color:var(--cp-ok)!important}
        .mod_turnitintooltwo_part_details .fa,.mod_turnitintooltwo_submissions_data_table .fa{color:var(--cp-soft)}
        .mod_turnitintooltwo #course_search_options,.mod_turnitintooltwo .create_checkboxes,.mod_turnitintooltwo iframe{border:1px solid var(--cp-line)}
        #migration-progress-bar{background-color:var(--cp-card)}
        #migration-progress,.enablemigrationtool{background-color:var(--cp-fill)}
        #migration-progress-bar{background-color:var(--cp-card)}
        #migration-progress,.enablemigrationtool{background-color:var(--cp-fill)}
        #fitem_id_enablemigrationtool,#migration-delete-selected #fitem_id_submitbutton,#migrationform #fitem_id_submitbutton{background-color:var(--cp-card)}
        .migrationheader{color:var(--cp-link)}
        .wiki-toc{border:1px solid var(--cp-line);background-color:var(--cp-raise)}
        .wiki-toc-title{color:var(--cp-soft)}
        .wiki-upload-section{border:1px solid var(--cp-line)}
        .ouw_deleted{background-color:var(--cp-warn)}
        .ouw_added{background-color:var(--cp-good)}
        .wiki-diff-container .wiki-diff-heading,.wiki-diff-container .no-overflow{border:1px solid var(--cp-line)}
        .path-mod-workshop .submission-summary .userdate{color:var(--cp-ink)}
        .path-mod-workshop .submission-full{border:1px solid var(--cp-line)}
        .path-mod-workshop .submission-full .header{background-color:var(--cp-line)}
        .path-mod-workshop .submission-full .header .userdate{color:var(--cp-ink)}
        .path-mod-workshop .submission-full .attachments .images div{border:1px solid var(--cp-line)}
        .path-mod-workshop .message.ok{color:var(--cp-ok);background-color:var(--cp-good)}
        .path-mod-workshop .message.error{color:var(--cp-late);background-color:var(--cp-bad)}
        .path-mod-workshop .message.info{color:var(--cp-link);background-color:var(--cp-raise)}
        .path-mod-workshop .userplan{border:1px solid var(--cp-line)}
        .path-mod-workshop .userplan dt{color:var(--cp-ink);background-color:var(--cp-raise);border-bottom:1px solid var(--cp-line)}
        .path-mod-workshop .userplan dt.active{color:var(--cp-ink);border:1px solid var(--cp-line);background-color:var(--cp-good)}
        .path-mod-workshop .userplan dt{border-top:1px solid var(--cp-line)}
        .path-mod-workshop .userplan dd{border-left:1px solid var(--cp-line);border-top:1px solid var(--cp-line)}
        .path-mod-workshop .userplan dt{border-right:1px solid var(--cp-line);border-left:1px solid var(--cp-line)}
        .path-mod-workshop .userplan dd{border-left:1px solid var(--cp-line);border-top:1px solid var(--cp-line);border-bottom:1px solid var(--cp-line)}
        .path-mod-workshop .userplan dd{border-right:1px solid var(--cp-line);background-color:var(--cp-raise)}
        .path-mod-workshop .userplan dd,.path-mod-workshop .userplan dd a,.path-mod-workshop .userplan dd a:link,.path-mod-workshop .userplan dd a:hover,.path-mod-workshop .userplan dd a:visited,.path-mod-workshop .userplan dd a:active,.path-mod-workshop .userplan dd.active,.path-mod-workshop .userplan dd.active a,.path-mod-workshop .userplan dd.active a:link,.path-mod-workshop .userplan dd.active a:hover,.path-mod-workshop .userplan dd.active a:visited,.path-mod-workshop .userplan dd.active a:active{color:var(--cp-ink)}
        .path-mod-workshop .userplan dd.active{border-left:1px solid var(--cp-line);border-right:1px solid var(--cp-line);background-color:var(--cp-good)}
        .path-mod-workshop .assessment-full{border:1px solid var(--cp-line)}
        .path-mod-workshop .assessment-full .header{background-color:var(--cp-line)}
        .path-mod-workshop .assessment-summary.graded .singlebutton input[type="submit"],.path-mod-workshop .example-summary.graded .singlebutton input[type="submit"]{background-color:var(--cp-good)}
        .path-mod-workshop .assessment-summary.notgraded .singlebutton input[type="submit"],.path-mod-workshop .example-summary.notgraded .singlebutton input[type="submit"]{background-color:var(--cp-bad)}
        .path-mod-workshop .assessment-full .overallfeedback .attachments .images div,.path-mod-workshop .grading-report,.path-mod-workshop .grading-report td{border:1px solid var(--cp-line)}
        .path-mod-workshop .grading-report tr.published td.submission{background-color:var(--cp-raise)}
        .path-mod-workshop .grading-report .givengrade.null .user,.path-mod-workshop .grading-report .receivedgrade.null .user{color:var(--cp-late)}
        .path-mod-workshop #workshop-viewlet-yourgrades .finalgrades .grade{border:1px solid var(--cp-line)}
        .path-mod-workshop #workshop-viewlet-yourgrades .finalgrades .grade.submissiongrade,.path-mod-workshop #workshop-viewlet-yourgrades .finalgrades .grade.assessmentgrade{background-color:var(--cp-raise)}
        .path-mod-workshop .feedback{border:1px solid var(--cp-line)}
        .path-mod-workshop .feedback .header{background-color:var(--cp-line)}
        .block_accessreview_success,.block_accessreview.block_accessreview_success.hasinfo{color:var(--cp-ok);background-color:var(--cp-raise)}
        .block_accessreview_danger,.block_accessreview.block_accessreview_danger.hasinfo{color:var(--cp-late);background-color:var(--cp-raise)}
        .block_accessreview_warning,.block_accessreview.block_accessreview_warning.hasinfo{color:var(--cp-hot);background-color:var(--cp-warn)}
        .block_accessreview_table{border-color:var(--cp-line)}
        pre[class*="language-"]{color:var(--cp-ink)}
        pre[class*="language-"]{background-color:var(--cp-raise)}
        .token.punctuation{color:var(--cp-soft)}
        .token.selector,.token.attr-name,.token.string,.token.char,.token.inserted{color:var(--cp-ok)}
        .token.operator,.token.entity,.token.url,.language-css .token.string,.style .token.string{color:var(--cp-hot)}
        .token.atrule,.token.attr-value,.token.keyword{color:var(--cp-link)}
        .token.regex,.token.important,.token.variable{color:var(--cp-hot)}
        .report-eventlist-name{color:var(--cp-soft)}
        table.flexible>tbody>tr:nth-child(n).newrow>td{background-color:var(--cp-line)}
        #page-report-progress-index #completion-progress th,#page-report-progress-index #completion-progress td{border-right:1px solid var(--cp-line)}
        .gradereport_history_usp .usp-ajax-content{border-top:1px solid var(--cp-line);border-bottom:1px solid var(--cp-line)}
        .gradereport_history_usp .usp-user{border-top:1px solid var(--cp-line)}
        .gradereport_history_usp .usp-user:nth-child(odd){background-color:var(--cp-raise)}
        .gradereport_history_usp .usp-first-added,.gradereport_history_usp .usp-more-results{border-top:1px solid var(--cp-line)}
        .path-grade-report-singleview div.reporttable{background-color:var(--cp-raise)}
        .path-grade-report-singleview .overrideexcludecheck{color:var(--cp-ok)}
        .path-grade-report-singleview .reporttable tbody tr,.path-grade-report-singleview .reporttable tbody tr:nth-of-type(odd),.path-grade-report-singleview .reporttable tbody tr:hover{background-color:var(--cp-card);border-bottom:1px solid var(--cp-line)}
        .path-grade-report-user .user-grade thead th,.grade-report-user .user-grade thead th,.path-grade-report-user .user-grade td,.grade-report-user .user-grade td,.path-grade-report-user .user-grade .baggt,.path-grade-report-user .user-grade .baggb,.grade-report-user .user-grade .baggt,.grade-report-user .user-grade .baggb,.path-grade-report-user .user-report-container,.grade-report-user .user-report-container,.path-grade-report-user .user-grade tbody tr,.grade-report-user .user-grade tbody tr,.path-grade-report-user .user-grade tbody tr:hover,.grade-report-user .user-grade tbody tr:hover{background-color:var(--cp-raise)}
        .path-grade-report-user .user-grade td.item,.grade-report-user .user-grade td.item{background-color:var(--cp-card);border-top:1px solid var(--cp-line);border-bottom:1px solid var(--cp-line)}
        .path-grade-report-user .user-grade th.column-itemname:not(.header,.category,.baggt,.baggb),.grade-report-user .user-grade th.column-itemname:not(.header,.category,.baggt,.baggb){background-color:var(--cp-card);border-bottom:1px solid var(--cp-line)}
        .path-grade-report-user .user-grade th.category,.grade-report-user .user-grade th.category{background-color:var(--cp-card);border:1px solid var(--cp-line)}
        .path-grade-report-user .user-grade th.category a.toggle-category i,.grade-report-user .user-grade th.category a.toggle-category i{color:var(--cp-ink)}
        .gradingform_guide-regrade{background-color:var(--cp-bad)}
        .gradingform_guide-restored{background-color:var(--cp-warn)}
        .gradingform_guide .criterion{border:1px solid var(--cp-line)}
        .gradingform_guide .criterion.even{background-color:var(--cp-raise)}
        .gradingform_guide.editor .addcriterion input,.gradingform_guide.editor .addcomment input{color:var(--cp-ink)}
        .gradingform_guide .criterion .description.error{background-color:var(--cp-bad)}
        .gradingform_rubric .criterion{border:1px solid var(--cp-line)}
        .gradingform_rubric .criterion.even td{background-color:var(--cp-raise)}
        .gradingform_rubric .criterion.odd td{background-color:var(--cp-card)}
        .gradingform_rubric .criterion .levels .level{border-left:1px solid var(--cp-line)}
        .gradingform_rubric .criterion .levels .level.last{border-right:1px solid var(--cp-line)}
        .gradingform_rubric.editor .addcriterion input,.gradingform_rubric.editor .addlevel input{color:var(--cp-ink)}
        .gradingform_rubric .criterion .description.error,.gradingform_rubric .criterion .levels .level .definition.error,.gradingform_rubric .criterion .levels .level .score.error,.gradingform_rubric-regrade{background-color:var(--cp-bad)}
        .gradingform_rubric-restored{background-color:var(--cp-warn)}
        .qbank-sortable-column{background-color:var(--cp-card)}
        .qbank_managecategories-categorylist{border:1px solid var(--cp-line)}
        .qbank_managecategories-item{border-top:1px solid var(--cp-line)}
        .qbank_managecategories-item .qbank_managecategories-item:first-child{border-top-color:var(--cp-line)}
        .qbank_managecategories-item.draghandle>.container:hover{border-color:var(--cp-brand)}
        .qbank_managecategories-newchild{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .qbehaviour_deferredcbm_slightlyunderconfident,.qbehaviour_deferredcbm_slightlyoverconfident,.qbehaviour_deferredcbm_underconfident,.qbehaviour_deferredcbm_overconfident{color:var(--cp-late)}
        .qbehaviour_deferredcbm_judgementok{color:var(--cp-ok)}
        .eupopup-closebutton{color:var(--cp-soft)}
        [data-region="displaytemplateexample"]{border:1px inset var(--cp-line)}
        .path-mod-workshop .mform.frozen #id_rubric-grid-wrapper th,.path-mod-workshop .mform.frozen #id_rubric-grid-wrapper td,.path-mod-workshop .assessmentform.rubric.grid #id_rubric-grid-wrapper th,.path-mod-workshop .assessmentform.rubric.grid #id_rubric-grid-wrapper td{border:1px solid var(--cp-line)}
        .tiny-aiplacement-spinner-style{color:var(--cp-link)}
        .tiny-aiplacement-generate-image,.tiny-aiplacement-generate-text{border:2px dashed var(--cp-line)}
        .tiny-aiplacement-aspect-ratio-btn{background-color:var(--cp-raise)}
        .tiny-aiplacement-aspect-ratio-btn input[type="radio"]:checked+.tiny-aiplacement-aspect-ratio-label{background-color:var(--cp-fill);border-color:var(--cp-brand)}
        .tiny_image_form .tiny_image_deleteicon .fa-trash,.tiny_media_form .tiny_media_delete_icon .fa-trash{color:var(--cp-ink)}
        .link_as_audio:hover i,.link_as_video:hover i{color:var(--cp-soft)}
        .fa-border{border-color:var(--fa-border-color,var(--cp-line))}
        .blockquote-footer{color:var(--cp-soft)}
        .form-control:focus,.form-select:focus,.form-check-input:focus{border-color:var(--cp-brand)}
        .form-check-input:checked,.form-check-input[type="checkbox"]:indeterminate{background-color:var(--cp-fill);border-color:var(--cp-brand)}
        .form-floating>:disabled~label,.form-floating>.form-control:disabled~label{color:var(--cp-soft)}
        .btn-hynavbar,.btn-hybackcolor{--bs-btn-color:var(--cp-ink);--bs-btn-bg:var(--cp-card);--bs-btn-border-color:var(--cp-line);--bs-btn-hover-color:var(--cp-ink);--bs-btn-hover-bg:var(--cp-card);--bs-btn-hover-border-color:var(--cp-line);--bs-btn-active-color:var(--cp-ink);--bs-btn-active-bg:var(--cp-card);--bs-btn-active-border-color:var(--cp-line);--bs-btn-disabled-color:var(--cp-ink);--bs-btn-disabled-bg:var(--cp-card);--bs-btn-disabled-border-color:var(--cp-line)}
        .btn-link{--bs-btn-disabled-color:var(--cp-soft)}
        .dropdown-menu{--bs-dropdown-link-hover-bg:var(--cp-fill);--bs-dropdown-link-active-bg:var(--cp-fill);--bs-dropdown-header-color:var(--cp-soft)}
        .nav-pills{--bs-nav-pills-link-active-bg:var(--cp-fill)}
        .navbar{--bs-navbar-color:var(--cp-ink);--bs-navbar-hover-color:var(--cp-ink)}
        .pagination{--bs-pagination-active-bg:var(--cp-fill);--bs-pagination-active-border-color:var(--cp-brand)}
        .list-group{--bs-list-group-active-bg:var(--cp-fill);--bs-list-group-active-border-color:var(--cp-brand)}
        #region-main{background-color:var(--cp-card)}
        .aalink.focus,a.focus.autolink,.aalink:focus,a.autolink:focus,#page-footer a:not([class]).focus,#page-footer a:not([class]):focus,.arrow_link.focus,.arrow_link:focus,a:not([class]).focus,a:not([class]):focus,.activityinstance>a.focus,.activityinstance>a:focus{color:var(--cp-ink);background-color:var(--cp-raise)}
        .green,.notifysuccess{color:var(--cp-ok)}
        .highlight{color:var(--cp-link)}
        .comment-paging .curpage,.path-tag .tag-index-items .tagarea{border:1px solid var(--cp-line)}
        .path-tag .tag-index-items .tagarea h3,.path-tag .tag-index-items .tagarea .h3{color:var(--cp-soft);border-bottom:solid 1px var(--cp-line)}
        .moodle-dialogue-base .moodle-dialogue-wrap{background-color:var(--cp-card);border:1px solid var(--cp-line)}
        .moodle-dialogue-base .moodle-dialogue-wrap .moodle-dialogue-hd{border-bottom:1px solid var(--cp-line)}
        .moodle-dialogue-base .moodle-dialogue .moodle-dialogue-bd body{background-color:var(--cp-card)}
        .moodle-dialogue-exception .param-stacktrace label{background-color:var(--cp-raise);border:1px solid var(--cp-line)}
        .moodle-dialogue-exception .param-stacktrace pre{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .moodle-dialogue-exception .param-stacktrace .stacktrace-call{color:var(--cp-ink);border-bottom:1px solid var(--cp-line)}
        .formlisting{background-color:var(--cp-card);border:1px solid var(--cp-line)}
        .formlistingmore{border:1px solid var(--cp-line);color:var(--cp-soft)}
        .formlistingrow{border-color:var(--cp-line);border-left:1px solid var(--cp-line);border-right:1px solid var(--cp-line);background-color:var(--cp-raise)}
        div.criteria-description{border:1px solid var(--cp-line)}
        .connected{color:var(--cp-ok)}
        .notconnected{color:var(--cp-late)}
        .statusbox.active{background-color:var(--cp-good)}
        .statusbox.inactive{background-color:var(--cp-warn)}
        .inplaceeditable.inplaceeditingon .editinstructions{color:var(--cp-link);border-color:var(--cp-brand);background-color:var(--cp-raise)}
        .popover.footer .popover-body .footer-section a,.popover.footer .popover-body .footer-section a .icon{color:var(--cp-ink)}
        .visually-hidden-focusable:active,.visually-hidden-focusable:focus{background-color:var(--cp-card)}
        .matchtext{background-color:var(--cp-raise);color:var(--cp-ink)}
        .nav-tabs:not(.more-nav),.nav-pills{--bs-nav-tabs-link-active-bg:var(--cp-fill);background-color:var(--cp-raise)}
        .dropzone-container .dropzone{border:2px dashed var(--cp-line)}
        .dropzone-container .dropzone.dragover{border:2px dashed var(--cp-brand)}
        .dropzone-container .dropzone-icon{color:var(--cp-soft)}
        .dropzone-container .dropzone-visually-hidden-focusable:active,.dropzone-container .dropzone-visually-hidden-focusable:focus{background-color:var(--cp-card)}
        .overlay-preview{border:2px dashed var(--cp-brand)}
        .overlay-preview .overlay-preview-content{background-color:var(--cp-fill)}
        .overlay-preview-borders{outline:2px dashed var(--cp-brand)}
        .collapse-list .collapse-list-item:hover,.collapse-list .collapse-list-item:focus{background-color:var(--cp-raise);border-color:var(--cp-brand)}
        .page-mycourses .block_myoverview .block-cards{border-top:1px solid var(--cp-line)}
        .select-menu ul[role="group"] li:first-child{color:var(--cp-soft)}
        blockquote{color:var(--cp-ink)}
        .pagelayout-maintenance .page-header-headings,.pagelayout-secure .page-header-headings{background-color:var(--cp-card)}
        .action-menu .dropdown-subpanel.content-displayed{background-color:var(--cp-raise)}
        .dropdown-item a{color:var(--cp-ink)}
        .dropdown-item-outline:focus,.dropdown-item-outline:focus-within{outline:solid var(--cp-brand)}
        .icon-box{background-color:var(--cp-raise)}
        .icon-circle{background-color:var(--cp-fill)}
        .icon-circle .icon{color:var(--cp-ink)}
        .icon-circle.reversed{background-color:var(--cp-fill)}
        .block .block-controls .dropdown-toggle{color:var(--cp-ink)}
        .region_main_settings_menu_proxy{background-color:var(--cp-card)}
        .block .block-cards .course-summaryitem{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .block .block-cards span.categoryname,.block .block-cards .btn-link,.block_recentlyaccesseditems a.card small,.block_recentlyaccesseditems a.card .small{color:var(--cp-ink)}
        .block-add{color:var(--cp-link);border-color:var(--cp-brand);background-color:var(--cp-raise)}
        .block-add .pluscontainer{border:1px solid var(--cp-brand)}
        .block-add:hover,.calendar_event_category{background-color:var(--cp-raise)}
        .calendar_event_category .commands a{color:var(--cp-link)}
        .calendar_event_course{background-color:var(--cp-warn)}
        .calendar_event_course .commands a{color:var(--cp-link)}
        .calendar_event_site{background-color:var(--cp-good)}
        .calendar_event_site .commands a{color:var(--cp-link)}
        .calendar_event_group{background-color:var(--cp-warn)}
        .calendar_event_group .commands a{color:var(--cp-link)}
        .calendar_event_user{background-color:var(--cp-raise)}
        .calendar_event_user .commands a{color:var(--cp-link)}
        .calendar_event_other{background-color:var(--cp-line)}
        .calendar_event_other .commands a{color:var(--cp-link)}
        .calendar-controls .drop-target{border:1px dashed var(--cp-brand)}
        .maincalendar .bottom span.footer-link:after{color:var(--cp-link)}
        .maincalendar .calendarmonth ul li .calendar-circle.calendar_event_category{background-color:var(--cp-raise)}
        .maincalendar .calendarmonth ul li .calendar-circle.calendar_event_course{background-color:var(--cp-warn)}
        .maincalendar .calendarmonth ul li .calendar-circle.calendar_event_site{background-color:var(--cp-good)}
        .maincalendar .calendarmonth ul li .calendar-circle.calendar_event_group{background-color:var(--cp-warn)}
        .maincalendar .calendarmonth ul li .calendar-circle.calendar_event_user{background-color:var(--cp-raise);border:2px solid var(--cp-brand)}
        .maincalendar .calendarmonth ul li .calendar-circle.calendar_event_other{background-color:var(--cp-line);border:2px solid var(--cp-brand)}
        .maincalendar .calendarmonth td.today .day-number-circle{background-color:var(--cp-fill)}
        .maincalendar .calendarmonth .clickable:hover{background-color:var(--cp-raise)}
        .maincalendar .calendar_event_category a:has(>.icon):hover,.maincalendar .calendar_event_course a:has(>.icon):hover,.maincalendar .calendar_event_site a:has(>.icon):hover,.maincalendar .calendar_event_group a:has(>.icon):hover,.maincalendar .calendar_event_user a:has(>.icon):hover{color:var(--cp-link)}
        .maincalendar .calendar_event_category,.maincalendar .calendar_event_user,.maincalendar .calendar_event_other{border-color:var(--cp-line)}
        .block .bottom span.footer-link:after,.block .minicalendar td a{color:var(--cp-link)}
        .block .minicalendar td.duration_global.duration_finish{background-color:var(--cp-good)}
        .block .minicalendar td.duration_category{border-top:1px solid var(--cp-line);border-bottom:1px solid var(--cp-line)}
        .block .minicalendar td.duration_category.duration_finish{background-color:var(--cp-raise)}
        .block .minicalendar td.duration_course.duration_finish,.block .minicalendar td.duration_group.duration_finish{background-color:var(--cp-warn)}
        .block .minicalendar td.duration_user{border-top:1px solid var(--cp-line);border-bottom:1px solid var(--cp-line)}
        .block .minicalendar td.duration_user.duration_finish{background-color:var(--cp-raise)}
        .block .minicalendar td.duration_other{border-top:1px solid var(--cp-line);border-bottom:1px solid var(--cp-line)}
        .block .minicalendar td.duration_other.duration_finish{background-color:var(--cp-line)}
        .block .calendar_filters li span.calendar_event_category i,.block .calendar_filters li span.calendar_event_course i,.block .calendar_filters li span.calendar_event_site i,.block .calendar_filters li span.calendar_event_group i,.block .calendar_filters li span.calendar_event_user i,.block .calendar_filters li span.calendar_event_other i{color:var(--cp-link)}
        [data-blockregion]:not([data-blockregion="content"]) .block.block_calendar_month .maincalendar .calendartable.calendarmonth td.clickable:not(.today):hover .day-number-circle{background-color:var(--cp-raise)}
        .cal_courses_flt{color:var(--cp-soft)}
        .content-bank-container.view-list .cb-listitem,.content-bank-container.view-list .cb-heading{border-bottom:1px solid var(--cp-line)}
        .content-bank-container.view-list .cb-column{border-right:1px solid var(--cp-line)}
        .btn.add-section{border:2px dashed var(--cp-line);color:var(--cp-link)}
        .btn.add-section:hover,.btn.add-section:focus{background-color:var(--cp-raise);border:2px solid var(--cp-brand);color:var(--cp-link)}
        .max-section-alert{border-top:2px dashed var(--cp-line);color:var(--cp-soft)}
        .course-section .section-item{border:1px solid var(--cp-line)}
        .course-section.hidden .section-item,.course-section.orphaned .section-item{background-color:var(--cp-raise)}
        .course-section.current>.section-item::before{border-left:var(--cp-brand) 3px solid}
        .course-section .sectionname>a{color:var(--cp-ink)}
        .course-section .availabilityinfo{background-color:var(--cp-raise)}
        .course-section .availabilityinfo .editavailability a:hover{background-color:var(--cp-line)}
        .course-section .section-summary-activities .icon{color:var(--cp-link)}
        .course-section .section-summary-activities+.section{border-top:1px solid var(--cp-line)}
        .course-section .section_goto .icon{color:var(--cp-link)}
        .activity{border-top:1px solid var(--cp-line)}
        .activity-item.hiddenactivity{background-color:var(--cp-raise)}
        .editing .activity-item:hover:not(:has(.activity:hover)),.editing .activity-item.selected{outline:2px solid var(--cp-brand)}
        .activity.dragging .activity-item{border:2px solid var(--cp-brand)}
        .activity-item .activity-dates,.activity-item .activity-completion .completion-dialog,.activity-item .activity-completion .completion-dialog .editcompletion a{color:var(--cp-ink)}
        .activity-item .activity-completion .completion-dialog .editcompletion a:hover{background-color:var(--cp-raise)}
        .activity-item .activity-groupmode-info,.activity-item .activity-altcontent.activity-description,.activity-item .activity-afterlink{border-top:1px solid var(--cp-line)}
        .course-content .divider hr,.changenumsections.disabled .course-content .divider hr{border-top:2px dashed var(--cp-line)}
        .course-content .divider:has(.btn.add-content:hover) hr{border-color:var(--cp-brand)}
        .changenumsections.disabled .course-content .divider:has(.btn.add-content:hover) hr{border-color:var(--cp-line)}
        .course-content .divider .btn.add-content{color:var(--cp-link);background-color:var(--cp-raise)}
        .course-content .divider .btn.add-content:hover,.course-content .divider .btn.add-content:focus{background-color:var(--cp-fill)}
        .changenumsections.disabled .course-content .divider .btn.add-content,.changenumsections.disabled .course-content .divider .btn.add-content:hover,.changenumsections.disabled .course-content .divider .btn.add-content:focus{color:var(--cp-soft);background-color:var(--cp-raise)}
        .bulkenabled .activity{border-top:2px dashed var(--cp-line)}
        .defaultactivitycompletion-item a{color:var(--cp-ink)}
        .move-activity-tree .collapse-list-item:hover,.move-activity-tree .collapse-list-item:focus{background-color:var(--cp-raise)}
        .move-activity-tree .collapse-list-item:hover a,.move-activity-tree .collapse-list-item:focus a{color:var(--cp-link)}
        .activity.subsection>.activity-item{border:1px solid var(--cp-line)}
        .editing .editinprogress:after{color:var(--cp-soft)}
        .course-being-dragged-proxy{color:var(--cp-link)}
        #frontpage-available-course-list .coursebox,#frontpage-course-list .coursebox,.course-search-result .coursebox{border:1px solid var(--cp-line)}
        [data-region="drawer"],.drawer,.drawer-md,.drawer-sm{background-color:var(--cp-raise)}
        .preferences-container .preference-table{border:1px solid var(--cp-line)}
        .preferences-container .preference-table tr th{border-left:1px solid var(--cp-line)}
        .preferences-container .preference-table tr td:nth-child(even),.notification-area{border:1px solid var(--cp-line)}
        .notification-area .control-area{border-right:1px solid var(--cp-line)}
        .notification-area .content-area .header{border-bottom:1px solid var(--cp-line)}
        .notification-area .content-area .header .timestamp{color:var(--cp-soft)}
        .notification-area .content-area .toggle-mode{border-right:1px solid var(--cp-line);border-bottom:1px solid var(--cp-line)}
        .message-app{background-color:var(--cp-raise)}
        .message-app .contact-status.online .icon{color:var(--cp-ok)}
        .message-app .list-group .list-group-item:hover{background-color:var(--cp-fill)}
        .message-app .message.send{background-color:var(--cp-line);color:var(--cp-ink)}
        .message-app .message.send .time{color:var(--cp-ink)}
        .message-app .message.send .tail{border-bottom-color:var(--cp-line)}
        .message-app .message.received{background-color:var(--cp-card);color:var(--cp-ink)}
        .message-app .message.received .time{color:var(--cp-ink)}
        .message-app .message.received .tail{border-bottom-color:var(--cp-line)}
        .message-app .day{color:var(--cp-ink)}
        #qtypechoicecontainer{color:var(--cp-ink);background-color:var(--cp-raise);border:1px solid var(--cp-line)}
        #chooseqtype .qtypes{border-bottom:1px solid var(--cp-line)}
        #chooseqtype .selected,#chooseqtype .instruction,#chooseqtype .qtypesummary{background-color:var(--cp-card)}
        .que .info{background-color:var(--cp-raise);border:1px solid var(--cp-line)}
        .que .outcome,.que .comment{color:var(--cp-hot);background-color:var(--cp-warn)}
        .que .outcome a,.que .comment a{color:var(--cp-link)}
        .que .formulation{color:var(--cp-ink);border-color:var(--cp-brand);background-color:var(--cp-raise)}
        .que .comment{color:var(--cp-ok);border-color:var(--cp-line);background-color:var(--cp-good)}
        .que .validationerror{color:var(--cp-late)}
        a#hidebankcmd{color:var(--cp-link)}
        .qbank_managecategories-item.qbank_managecategories-droptarget-before,.qbank_managecategories-item .qbank_managecategories-item.qbank_managecategories-droptarget-before,.qbank_managecategories-categorylist.qbank_managecategories-droptarget-before>.qbank_managecategories-item:first-child{border-top-color:var(--cp-brand)}
        .qbank_managecategories-item.qbank_managecategories-droptarget,.qbank_managecategories-categorylist.qbank_managecategories-droptarget>.qbank_managecategories-item:last-child{border-bottom-color:var(--cp-brand)}
        .qbank_managecategories-newchild.qbank_managecategories-droptarget{border-color:var(--cp-brand);color:var(--cp-link)}
        .simplesearchform .btn-submit,.simplesearchform .btn-clear{color:var(--cp-soft)}
        .simplesearchform .btn-submit{background-color:var(--cp-raise)}
        .simplesearchform .collapse.show,.simplesearchform .collapsing,.form-autocomplete-suggestions{background-color:var(--cp-card)}
        .form-autocomplete-suggestions li{color:var(--cp-ink)}
        .form-autocomplete-suggestions li:hover,.form-autocomplete-suggestions li:focus,.form-autocomplete-suggestions li[aria-selected="true"]{background-color:var(--cp-fill)}
        .form-autocomplete-suggestions li[aria-disabled="true"]{color:var(--cp-soft)}
        .form-autocomplete-suggestions li.suggestions-heading{color:var(--cp-ink);background-color:var(--cp-card)}
        .form-autocomplete-downarrow{color:var(--cp-ink)}
        .form-autocomplete-downarrow .loading-icon{background-color:var(--cp-card)}
        .pagelayout-login #page{background-color:var(--cp-raise)}
        .login-container{background-color:var(--cp-card)}
        .login-container .login-divider{border-top:1px solid var(--cp-line)}
        .login-container .login-identityproviders .login-identityprovider-btn{border:1px solid var(--cp-line)}
        .login-container .divider{background-color:var(--cp-line)}
        .path-mod .activity-header:not(:empty){background-color:var(--cp-raise)}
        .path-mod .activity-information .activity-dates,.path-mod .activity-information .completion-info{border-bottom:1px solid var(--cp-line)}
        .forumpost{border:1px solid var(--cp-line)}
        .path-mod-forum .nested-v2-display-mode .rating-aggregate-container,.path-mod-forum.nested-v2-display-mode .rating-aggregate-container{background-color:var(--cp-raise);color:var(--cp-ink)}
        .path-mod-forum .nested-v2-display-mode .dimmed_text,.path-mod-forum.nested-v2-display-mode .dimmed_text{color:var(--cp-soft)!important}
        .path-mod-forum .nested-v2-display-mode .forum-post-container .replies-container .forum-post-container,.path-mod-forum.nested-v2-display-mode .forum-post-container .replies-container .forum-post-container{border-top:1px solid var(--cp-line)}
        .path-mod-forum .unified-grader .drawer-button.active::after{background-color:var(--cp-fill)}
        .path-mod-forum .unified-grader .nested-v2-display-mode .parent-container .author-image-container:after{background-color:var(--cp-raise)}
        .userloggedinas .usermenu .userbutton .avatars .avatar.current .userinitials.size-35{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .userinitials{background-color:var(--cp-raise);color:var(--cp-ink)}
        .path-mod-quiz #mod_quiz_navblock span.qnbutton{color:var(--cp-ink)}
        .path-mod-quiz #mod_quiz_navblock .qnbutton.correct,.path-mod-quiz #mod_quiz_navblock .qnbutton.correct .trafficlight{background-color:var(--cp-good)}
        .path-mod-quiz #mod_quiz_navblock .qnbutton.incorrect,.path-mod-quiz #mod_quiz_navblock .qnbutton.incorrect .trafficlight{background-color:var(--cp-bad)}
        .path-mod-quiz #mod_quiz_navblock .qnbutton.partiallycorrect,.path-mod-quiz #mod_quiz_navblock .qnbutton.partiallycorrect .trafficlight{background-color:var(--cp-warn)}
        .path-mod-quiz #mod_quiz_navblock .qnbutton.blocked,.path-mod-quiz #mod_quiz_navblock .qnbutton.blocked .trafficlight,.path-mod-quiz #mod_quiz_navblock .qnbutton.complete,.path-mod-quiz #mod_quiz_navblock .qnbutton.complete .trafficlight,.path-mod-quiz #mod_quiz_navblock .qnbutton.answersaved,.path-mod-quiz #mod_quiz_navblock .qnbutton.answersaved .trafficlight,.path-mod-quiz #mod_quiz_navblock .qnbutton.requiresgrading,.path-mod-quiz #mod_quiz_navblock .qnbutton.requiresgrading .trafficlight{background-color:var(--cp-line)}
        .path-mod-quiz #mod_quiz_navblock .qnbutton.correct .trafficlight{color:var(--cp-ok)}
        .path-mod-quiz #mod_quiz_navblock .qnbutton.notanswered .trafficlight,.path-mod-quiz #mod_quiz_navblock .qnbutton.incorrect .trafficlight{color:var(--cp-late)}
        .path-mod-quiz #mod_quiz_navblock .qnbutton.complete .trafficlight,.path-mod-quiz #mod_quiz_navblock .qnbutton.answersaved .trafficlight,.path-mod-quiz #mod_quiz_navblock .qnbutton.requiresgrading .trafficlight{background-color:var(--cp-line)}
        #quiz-timer-wrapper #quiz-timer{background-color:var(--cp-card)}
        #quiz-timer-wrapper #quiz-timer.timeleft11,#quiz-timer-wrapper #quiz-timer.timeleft12,#quiz-timer-wrapper #quiz-timer.timeleft13,#quiz-timer-wrapper #quiz-timer.timeleft14,#quiz-timer-wrapper #quiz-timer.timeleft15,#quiz-timer-wrapper #quiz-timer.timeleft16{background-color:var(--cp-bad);color:var(--cp-ink)}
        .path-mod-feedback div.feedback_is_dependent{background-color:var(--cp-fill)}
        .path-mod-feedback span.feedback_depend{color:var(--cp-late)}
        .path-mod-feedback hr.feedback_pagebreak{color:var(--cp-soft);background-color:var(--cp-fill)}
        .path-mod-feedback #feedback_edit_form [id*=_feedback_item_].feedback_itemlist,.path-mod-feedback #feedback_edit_form .feedback_itemlist.sortable-list-is-dragged{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .path-mod-feedback #feedback_edit_form [id*=_feedback_item_].feedback_itemlist.sortable-list-current-position,.path-mod-feedback #feedback_edit_form .feedback_itemlist.sortable-list-is-dragged.sortable-list-current-position{background-color:var(--cp-raise)}
        .path-mod-feedback table.analysis{border-top:1px solid var(--cp-line)}
        .path-mod-feedback table.analysis tr:hover{background-color:var(--cp-line)}
        #page-report-outline-index .generaltable tbody tr{background-color:var(--cp-card)}
        #page-report-outline-user .section{border:1px solid var(--cp-line)}
        #page-report-log-index #menumodid option:disabled{color:var(--cp-ink)}
        .btn-icon.icons-collapse-expand{color:var(--cp-link);background-color:var(--cp-raise)}
        .btn-icon.icons-collapse-expand:hover{outline:2px solid var(--cp-brand)}
        .btn-icon.icons-collapse-expand:focus-visible,.btn-icon.icons-collapse-expand.focus{outline:.1rem solid var(--cp-brand)}
        .btn-subtle-hynavbar,.btn-subtle-hybackcolor,.btn-subtle-secondary,.btn-subtle-warning{--bs-btn-hover-color:var(--cp-ink)}
        .path-grade-report-user .gradepass{color:var(--cp-ok)}
        .path-grade-report-user .gradefail{color:var(--cp-late)}
        .gradingform_rubric.evaluate .criterion .levels .level:hover,.gradingform_rubric.evaluate .criterion .levels .level.checked{background-color:var(--cp-good)}
        .gradingform_rubric.evaluate .criterion .levels .level.checked{border-left:1px solid var(--cp-line)}
        .gradingform_rubric .criterion .score{color:var(--cp-ok)}
        .gradingform_rubric .criterion .level.currentchecked{background-color:var(--cp-bad)}
        .gradingform_rubric .criterion .level.checked{background-color:var(--cp-good)}
        .gradingform_rubric .criterion .level .delete input:hover{background-color:var(--cp-line)}
        .search-widget .dropdown-menu .unsearchablecontentcontainer{border-top:1px solid var(--cp-line)}
        .popover-region-toggle::before{border-bottom:10px solid var(--cp-line)}
        .popover-region-toggle::after{border-bottom:9px solid var(--cp-line)}
        .popover-region-container{border:1px solid var(--cp-line);background-color:var(--cp-card)}
        .popover-region-header-container{border-bottom:1px solid var(--cp-line)}
        .popover-region-footer-container{border-top:1px solid var(--cp-line)}
        .content-item-container{border-bottom:1px solid var(--cp-line)}
        .content-item-container:hover{background-color:var(--cp-fill)}
        .content-item-container.unread{background-color:var(--cp-raise)}
        .content-item-container.unread:hover{background-color:var(--cp-fill)}
        .content-item-container.selected{background-color:var(--cp-fill);border-color:var(--cp-brand)}
        #page.drawers .main-inner{background-color:var(--cp-card)}
        .drawer-toggles .drawer-toggler .btn{background-color:var(--cp-line)}
        .toast.toast-success,.toast.toast-success .toast-header{color:var(--cp-ok)}
        .toast.toast-danger,.toast.toast-danger .toast-header{color:var(--cp-late)}
        .toast.toast-info,.toast.toast-info .toast-header{color:var(--cp-link)}
        .toast.toast-warning,.toast.toast-warning .toast-header{color:var(--cp-hot)}
        .navbar.fixed-top{border-bottom:var(--cp-line) 1px solid}
        .navbar.fixed-top .divider{background-color:var(--cp-line)}
        .courseindex .courseindex-item .courseindex-link:hover,.courseindex .courseindex-item .courseindex-link:focus,.courseindex .courseindex-item .courseindex-chevron:hover,.courseindex .courseindex-item .courseindex-chevron:focus,.courseindex .courseindex-item:hover,.courseindex .courseindex-item:focus,.courseindex .courseindex-item:hover .courseindex-link,.courseindex .courseindex-item:hover .courseindex-chevron,.courseindex .courseindex-item:focus .courseindex-link,.courseindex .courseindex-item:focus .courseindex-chevron,.courseindex .courseindex-item:hover.dimmed,.courseindex .courseindex-item:focus.dimmed,.courseindex .courseindex-item:hover.dimmed .courseindex-link,.courseindex .courseindex-item:hover.dimmed .courseindex-chevron,.courseindex .courseindex-item:focus.dimmed .courseindex-link,.courseindex .courseindex-item:focus.dimmed .courseindex-chevron{color:var(--cp-ink)}
        .courseindex .courseindex-item:hover.pageitem,.courseindex .courseindex-item:hover .pageitem,.courseindex .courseindex-item:focus.pageitem,.courseindex .courseindex-item:focus .pageitem{background-color:var(--cp-fill)}
        .courseindex .courseindex-item.dragging{border:1px solid var(--cp-brand);background-color:var(--cp-raise)}
        .courseindex .courseindex-item.active{background-color:var(--cp-raise);border-color:var(--cp-line)}
        .courseindex .courseindex-item.dimmed,.courseindex .courseindex-item.dimmed .courseindex-link,.courseindex .courseindex-item.dimmed .courseindex-chevron{color:var(--cp-soft)}
        .courseindex .courseindex-item.pageitem{background-color:var(--cp-fill)}
        .courseindex .courseindex-item .completioninfo.completion_complete{color:var(--cp-ok)}
        .courseindex .courseindex-item .completioninfo.completion_fail{color:var(--cp-late)}
        .courseindex .courseindex-section.dragging{border:1px solid var(--cp-brand);background-color:var(--cp-raise)}
        .courseindex .courseindex-section.current{border-left:solid 3px var(--cp-brand)}
        .moremenu .nav-link:hover,.moremenu .nav-link:focus{background-color:var(--cp-raise)}
        .moremenu .nav-link.active,.moremenu .nav-link.active:focus,.moremenu .nav-link.active:hover{background-color:var(--cp-raise);border-bottom-color:var(--cp-brand)}
        .moremenu .nav-tabs{background-color:var(--cp-card)}
        .moremenu .dropdownmoremenu>.dropdown-menu .dropdown-menu .dropdown-item{background-color:var(--cp-raise)}
        .moremenu .dropdownmoremenu>.dropdown-menu .dropdown-menu .dropdown-item:hover,.moremenu .dropdownmoremenu>.dropdown-menu .dropdown-menu .dropdown-item:focus,.moremenu .dropdown-item[aria-current="true"]:focus-within,.moremenu .dropdown-item[aria-current="true"]:hover,.moremenu .dropdown-item.active:focus-within,.moremenu .dropdown-item.active:hover{background-color:var(--cp-fill)}
        .primary-navigation .navigation .nav-link{color:var(--cp-ink)}
        .secondary-navigation .navigation{background-color:var(--cp-card)}
        .tertiary-navigation.full-width-bottom-border{border-bottom:1px solid var(--cp-line)}
        .tertiary-navigation .navitem-divider{background-color:var(--cp-line)}
        .popover-process-monitor .queue-process{border-bottom:1px solid var(--cp-line)}
        .dropdown-item a,.close,.close:hover{color:var(--cp-ink)}
        .custom-control-input:checked~.custom-control-label::before{border-color:var(--cp-brand);background-color:var(--cp-fill)}
        .custom-control-input:focus:not(:checked)~.custom-control-label::before{border-color:var(--cp-brand)}
        .custom-control-input:not(:disabled):active~.custom-control-label::before{background-color:var(--cp-fill);border-color:var(--cp-brand)}
        .custom-control-input[disabled]~.custom-control-label,.custom-control-input:disabled~.custom-control-label{color:var(--cp-soft)}
        .custom-checkbox .custom-control-input:indeterminate~.custom-control-label::before{border-color:var(--cp-brand);background-color:var(--cp-fill)}
        .custom-switch .custom-control-label::after{background-color:var(--cp-fill)}
        .custom-select:focus{border-color:var(--cp-brand)}
        .custom-select:disabled{color:var(--cp-soft);background-color:var(--cp-raise)}
        .custom-file-input:focus~.custom-file-label{border-color:var(--cp-brand)}
        .hydropdown .hydropbtn{background-color:var(--cp-raise)}
        .hydropdown-content{background-color:var(--cp-line)}
        .list-group-item.active{background-color:var(--cp-fill);border-color:var(--cp-brand)}
        .list-group-item-action,.category .info h3 a,.category .info .h3 a,h4 a,.h4 a{color:var(--cp-link)}
        .course-header-txt{background-color:var(--cp-raise)}
        .course_category_tree .category.with_children.collapsed>.info>.categoryname::after,.course_category_tree .category.with_children>.info>.categoryname::after,.course_category_tree .category>.info>.categoryname::after{color:var(--cp-link)}
        .course_category_tree .category>.info>.categoryname{border-top:1px solid var(--cp-line);color:var(--cp-link)}
        .collapsible-actions .collapseexpand,.collapsible-actions a{background-color:var(--cp-card);border:1px solid var(--cp-line);color:var(--cp-ink)}
        .chip{background-color:var(--cp-raise)}
        .chip img{background-color:var(--cp-card)}
        .single-course{background-color:var(--cp-line)}
        img.activityicon{border:1px solid var(--cp-brand)}
        .accordioneducard{color:var(--cp-ink)}
        .paneleducard{background-color:var(--cp-card)}
        .coursetopnav,.coursetopnavicon:after,.coursetopnavicon1:after{color:var(--cp-link)}
        .enrol{background-color:var(--cp-fill)}
        .aalink.focus,a.focus.autolink,.aalink:focus,a.autolink:focus,#page-footer a:not([class]).focus,#page-footer a:not([class]):focus,.arrow_link.focus,.arrow_link:focus,a:not([class]).focus,a:not([class]):focus,.activityinstance>a.focus,.activityinstance>a:focus,.dashboard-card a.coursename{color:var(--cp-ink)}
        .almond-blog{border:0 solid var(--cp-line)}
        .almond-blog-header a,.blog_entry .audience{color:var(--cp-link)}
        .block_blog_tags .s20{border:1px solid var(--cp-brand)}
        .block11design1 .tag-top,.block11design2 .tag-top{background-color:var(--cp-raise);color:var(--cp-ink)}
        .gray-bg{background-color:var(--cp-raise)}
        .white-bg{background-color:var(--cp-card)}
        .black{color:var(--cp-ink)}
        .footer-dec p{color:var(--cp-soft)}
        .address-line p a:hover{color:var(--cp-link)}
        .footer-header-underline{border-bottom:2px solid var(--cp-brand)}
        .social-links li:hover{background-color:var(--cp-fill)}
        .footer-menu li a:hover{background-color:var(--cp-card)}
        hr{border-bottom:1px solid var(--cp-line)}
        label{color:var(--cp-ink)}
        .separator{border-top:1px solid var(--cp-line)}
        .hybtn{border:2px solid var(--cp-brand)}
        .hybtn:hover{color:var(--cp-link)}
        .breadcrumb > .active{color:var(--cp-soft)}
        .header-area{border-top:5px solid var(--cp-brand)}
        .header-area.sticky{background-color:var(--cp-card)}
        .main-menu li.active a{color:var(--cp-link)}
        .hire-us-button{border-color:var(--cp-line)!important}
        .single-course,.single-icon-box{background-color:var(--cp-line)}
        .icon-box-content{background-color:var(--cp-fill)}
        .item-icon i{background-color:var(--cp-fill);border:1px solid var(--cp-brand)}
        .item-icon i:hover{color:var(--cp-link)}
        .single-project{background-color:var(--cp-line)}
        .project-inner:after,.course-inner:after{background-color:var(--cp-fill)}
        .course-project,.video-img-thumbnail{background-color:var(--cp-line)}
        .video-img-thumbnail a:hover{color:var(--cp-link)}
        .single-choose-item h6{color:var(--cp-ink)}
        .single-choose-item p{color:var(--cp-soft)}
        .single-course-item h6{color:var(--cp-ink)}
        .single-course-item p{color:var(--cp-soft)}
        .post-heading{color:var(--cp-ink)}
        .post-content-text{color:var(--cp-soft)}
        .blog-tags a,.blog-btn .read-more-btn{color:var(--cp-ink)}
        .blog-btn .read-more-btn:hover,.blog-tags a:hover{color:var(--cp-link)}
        .testimonial-content i,.testimonial-content p{color:var(--cp-soft)}
        .testimonial-content p{border-bottom:1px solid var(--cp-line)}
        .author-content a{color:var(--cp-ink)}
        .author-content a:hover{color:var(--cp-link)}
        .scrollUp{background-color:var(--cp-fill)}
        `;

  function uiCss() {
    // same rule for course pages and activity pages
    const bm = (sel) => ['body.path-course-view', 'body.path-mod'].map((p) => `${p} ${sel}`).join(', ');
    const course = 'body.path-course-view .course-content';
    return `
      html.cp-on { ${LIGHT} color-scheme: light; background: var(--cp-page) !important; }
      html.cp-on.cp-dark { ${DARK} color-scheme: dark; }

      /* ================= SITE COLOURS: Bootstrap's own variables ================= */
      html.cp-on {
        --bs-body-bg: var(--cp-card); --bs-body-color: var(--cp-ink); --bs-emphasis-color: var(--cp-ink);
        --bs-body-bg-rgb: 251,245,233; --bs-body-color-rgb: 53,36,26; --bs-emphasis-color-rgb: 53,36,26;
        --bs-secondary-color: var(--cp-soft); --bs-secondary-color-rgb: 101,77,60; --bs-tertiary-color: var(--cp-soft);
        --bs-secondary-bg: var(--cp-raise); --bs-tertiary-bg: var(--cp-raise); --bs-secondary-bg-rgb: 243,232,213; --bs-tertiary-bg-rgb: 243,232,213;
        --bs-border-color: var(--cp-line); --bs-border-color-translucent: var(--cp-line);
        --bs-link-color: var(--cp-link); --bs-link-hover-color: var(--cp-brand-hi); --bs-link-color-rgb: 122,75,42; --bs-link-hover-color-rgb: 101,59,31;
        --bs-primary: var(--cp-fill); --bs-primary-rgb: 122,75,42; --bs-secondary: var(--cp-near-bg); --bs-secondary-rgb: 226,208,180;
        --bs-light: var(--cp-raise); --bs-light-rgb: 243,232,213; --bs-hynavbar-rgb: 251,245,233; --bs-hybackcolor-rgb: 251,245,233;
        --bs-hynavbar: var(--cp-card); --bs-hybackcolor: var(--cp-card);
        --bs-gray-100: var(--cp-raise); --bs-gray-200: var(--cp-raise); --bs-gray-300: var(--cp-line); --bs-gray-400: var(--cp-line);
        --bs-primary-bg-subtle: var(--cp-raise); --bs-secondary-bg-subtle: var(--cp-raise); --bs-info-bg-subtle: var(--cp-raise); --bs-light-bg-subtle: var(--cp-raise);
        --bs-success-bg-subtle: var(--cp-good); --bs-warning-bg-subtle: var(--cp-warn); --bs-danger-bg-subtle: var(--cp-bad);
        --bs-primary-text-emphasis: var(--cp-ink); --bs-secondary-text-emphasis: var(--cp-ink); --bs-info-text-emphasis: var(--cp-ink); --bs-light-text-emphasis: var(--cp-ink);
        --bs-success-text-emphasis: var(--cp-ok); --bs-warning-text-emphasis: var(--cp-hot); --bs-danger-text-emphasis: var(--cp-late);
        --bs-primary-border-subtle: var(--cp-line); --bs-secondary-border-subtle: var(--cp-line); --bs-info-border-subtle: var(--cp-line);
        --bs-success-border-subtle: var(--cp-line); --bs-warning-border-subtle: var(--cp-line); --bs-danger-border-subtle: var(--cp-line);
      }
      html.cp-on.cp-dark {
        --bs-body-bg-rgb: 44,33,27; --bs-body-color-rgb: 244,233,218; --bs-emphasis-color-rgb: 244,233,218; --bs-secondary-color-rgb: 198,176,155;
        --bs-secondary-bg-rgb: 56,43,35; --bs-tertiary-bg-rgb: 56,43,35; --bs-link-color-rgb: 226,178,124; --bs-link-hover-color-rgb: 233,191,142;
        --bs-primary-rgb: 133,85,47; --bs-secondary-rgb: 84,64,47; --bs-light-rgb: 56,43,35; --bs-hynavbar-rgb: 44,33,27; --bs-hybackcolor-rgb: 44,33,27;
      }
      html.cp-on {
        ${SITE_COLOURS}
        /* by hand, so these win over the generated ones above */
        body { background: transparent !important; color: var(--cp-ink); }
        #page, #page-wrapper, #page.drawers, #page.drawers .main-inner, #topofscroll, #page-content, #region-main-box, #region-main { background: transparent !important; }
        .bg-white, .bg-body { background-color: var(--cp-card) !important; }
        .bg-light, .bg-body-secondary, .bg-body-tertiary, .bg-gray { background-color: var(--cp-raise) !important; }
        .text-dark, .text-black, .text-body, .text-reset, .text-bg-secondary, .badge.bg-secondary, .badge.bg-light, .text-bg-light { color: var(--cp-ink) !important; }
        .text-muted, .text-secondary, .dimmed_text, .dimmed_text a { color: var(--cp-soft) !important; }
        .text-primary, .text-info, .link-primary { color: var(--cp-link) !important; }
        .text-success { color: var(--cp-ok) !important; } .text-danger { color: var(--cp-late) !important; } .text-warning { color: var(--cp-hot) !important; }
        .border, .border-top, .border-bottom, .border-start, .border-end { border-color: var(--cp-line) !important; }
        .navbar { background: var(--cp-card) !important; border-color: var(--cp-line) !important; --bs-navbar-color: var(--cp-ink); --bs-navbar-active-color: var(--cp-ink); --bs-navbar-hover-color: var(--cp-brand); --bs-navbar-brand-color: var(--cp-ink); }
        .navbar .nav-link:not(.active), .navbar .icon, .navbar .usertext, .navbar .dropdown-toggle::after, .navbar .popover-region-toggle { color: var(--cp-ink) !important; }
        .btn-primary { --bs-btn-color: var(--cp-on-brand); --bs-btn-bg: var(--cp-brand); --bs-btn-border-color: var(--cp-brand); --bs-btn-hover-color: var(--cp-on-brand); --bs-btn-hover-bg: var(--cp-brand-hi); --bs-btn-hover-border-color: var(--cp-brand-hi); --bs-btn-active-color: var(--cp-on-brand); --bs-btn-active-bg: var(--cp-brand-hi); --bs-btn-active-border-color: var(--cp-brand-hi); --bs-btn-disabled-color: var(--cp-on-brand); --bs-btn-disabled-bg: var(--cp-brand); --bs-btn-disabled-border-color: var(--cp-brand); }
        .btn-secondary, .btn-light { --bs-btn-color: var(--cp-ink); --bs-btn-bg: var(--cp-raise); --bs-btn-border-color: var(--cp-line); --bs-btn-hover-color: var(--cp-ink); --bs-btn-hover-bg: var(--cp-near-bg); --bs-btn-hover-border-color: var(--cp-brand); --bs-btn-active-color: var(--cp-ink); --bs-btn-active-bg: var(--cp-line); --bs-btn-active-border-color: var(--cp-line); --bs-btn-disabled-color: var(--cp-soft); --bs-btn-disabled-bg: var(--cp-near-bg); --bs-btn-disabled-border-color: var(--cp-near-bg); }
        .btn-outline-primary, .btn-outline-secondary, .btn-outline-info { --bs-btn-color: var(--cp-ink); --bs-btn-bg: transparent; --bs-btn-border-color: var(--cp-line); --bs-btn-hover-color: var(--cp-ink); --bs-btn-hover-bg: var(--cp-raise); --bs-btn-hover-border-color: var(--cp-brand); --bs-btn-active-color: var(--cp-on-brand); --bs-btn-active-bg: var(--cp-brand); --bs-btn-active-border-color: var(--cp-brand); }
        .btn-link { --bs-btn-color: var(--cp-link); --bs-btn-hover-color: var(--cp-brand-hi); --bs-btn-active-color: var(--cp-brand-hi); }
        .btn-icon { --bs-btn-color: var(--cp-ink); color: var(--cp-ink); } .btn-icon:hover, .btn-icon:focus { background-color: var(--cp-raise); }
        .btn-close { filter: none; }
        .form-control, .form-select, .custom-select, .input-group-text, textarea, select, input[type="text"], input[type="password"], input[type="email"], input[type="number"], input[type="search"], input[type="url"] {
          background-color: var(--cp-card); color: var(--cp-ink); border-color: var(--cp-edge);   /* boxes you type in have a clearer edge */
        }
        .form-control:focus, .form-select:focus, .custom-select:focus { background-color: var(--cp-card); color: var(--cp-ink); border-color: var(--cp-brand); box-shadow: 0 0 0 3px color-mix(in srgb, var(--cp-brand) 30%, transparent); }
        .form-control:disabled, .form-control[readonly] { background-color: var(--cp-raise); }
        ::placeholder { color: var(--cp-soft) !important; opacity: 1; }
        .form-check-input { background-color: var(--cp-card); border-color: var(--cp-soft); } .form-check-input:checked { background-color: var(--cp-fill); border-color: var(--cp-fill); }
        .table, table.generaltable { --bs-table-bg: transparent; --bs-table-color: var(--cp-ink); --bs-table-border-color: var(--cp-line); --bs-table-striped-bg: var(--cp-raise); --bs-table-striped-color: var(--cp-ink); --bs-table-hover-bg: var(--cp-raise); --bs-table-hover-color: var(--cp-ink); --bs-table-active-bg: var(--cp-raise); --bs-table-active-color: var(--cp-ink); color: var(--cp-ink); background-color: var(--cp-card); border-color: var(--cp-line); }
        .table-active, .table-secondary, .table-light, .table-info, .table-primary { --bs-table-bg: var(--cp-raise); --bs-table-color: var(--cp-ink); }
        .table-success { --bs-table-bg: var(--cp-good); --bs-table-color: var(--cp-ink); } .table-warning { --bs-table-bg: var(--cp-warn); --bs-table-color: var(--cp-ink); } .table-danger { --bs-table-bg: var(--cp-bad); --bs-table-color: var(--cp-ink); }
        .dropdown-menu { --bs-dropdown-bg: var(--cp-card); --bs-dropdown-color: var(--cp-ink); --bs-dropdown-border-color: var(--cp-line); --bs-dropdown-link-color: var(--cp-ink); --bs-dropdown-link-hover-color: var(--cp-ink); --bs-dropdown-link-hover-bg: var(--cp-raise); --bs-dropdown-link-active-color: #fffaf2; --bs-dropdown-link-active-bg: var(--cp-fill); --bs-dropdown-divider-bg: var(--cp-line); --bs-dropdown-header-color: var(--cp-soft); }
        .dropdown-item:hover, .dropdown-item:focus, .dropdown-item:hover .icon, .dropdown-item:hover a { background-color: var(--cp-raise); color: var(--cp-ink); }
        .dropdown-item.active, .dropdown-item[aria-current="true"], .dropdown-item[aria-selected="true"] { background-color: var(--cp-fill); color: #fffaf2; }
        .card { --bs-card-bg: var(--cp-card); --bs-card-color: var(--cp-ink); --bs-card-border-color: var(--cp-line); --bs-card-cap-bg: var(--cp-raise); --bs-card-cap-color: var(--cp-ink); }
        .list-group { --bs-list-group-bg: var(--cp-card); --bs-list-group-color: var(--cp-ink); --bs-list-group-border-color: var(--cp-line); --bs-list-group-action-color: var(--cp-ink); --bs-list-group-action-hover-color: var(--cp-ink); --bs-list-group-action-hover-bg: var(--cp-raise); --bs-list-group-action-active-color: var(--cp-ink); --bs-list-group-action-active-bg: var(--cp-raise); --bs-list-group-active-color: #fffaf2; --bs-list-group-active-bg: var(--cp-fill); --bs-list-group-active-border-color: var(--cp-fill); }
        .modal { --bs-modal-bg: var(--cp-card); --bs-modal-color: var(--cp-ink); --bs-modal-border-color: var(--cp-line); --bs-modal-header-border-color: var(--cp-line); --bs-modal-footer-border-color: var(--cp-line); }
        /* uploading and choosing files */
        .file-picker .fp-content, .fp-panel-button, .fp-iconview .fp-filename-field .fp-filename, .filepicker-filelist .dndupload-target, .filemanager-container .dndupload-target { background: var(--cp-card); color: var(--cp-ink); }
        .file-picker .fp-list .fp-repo.active, .file-picker .ygtvfocus, .filemanager .ygtvfocus, .fitem.disabled .filepicker-filelist, .fitem.disabled .filemanager-container { background: var(--cp-raise); }
        .filemanager-container, .filepicker-filelist, .fp-navbar, .filepicker-filelist .filepicker-container, .filemanager.fm-noitems .fm-empty-container { border-color: var(--cp-line); }
        .filepicker-filelist .dndupload-target, .filemanager-container .dndupload-target { border-color: var(--cp-brand); } .dndupload-arrow { color: var(--cp-soft); }
        .fp-iconview .fp-thumbnail, .fp-select .fp-thumbnail { background: #fbf5e9; border-color: var(--cp-line); border-radius: 8px; }   /* light in both modes: the file icons are dark */
        .fp-iconview .fp-thumbnail:hover { background: #fffaf2; border-color: var(--cp-brand); }
        .fp-iconview .fp-thumbnail img, .fp-select .fp-thumbnail img { border-color: transparent; }
        .fp-viewbar:not(.disabled) a.checked { background-color: var(--cp-fill); border-color: var(--cp-fill); color: #fffaf2; } .fp-viewbar a.checked .icon { color: inherit; }
        .filemanager .yui3-datatable-header { background: var(--cp-raise) !important; color: var(--cp-ink) !important; border-color: var(--cp-line) !important; }
        .filemanager .yui3-datatable-odd .yui3-datatable-cell, .filemanager .yui3-datatable-even .yui3-datatable-cell { background-color: var(--cp-card) !important; color: var(--cp-ink); border-color: var(--cp-line); }
        .filemanager.fp-select .fp-reflist .fp-value { background: var(--cp-raise); border-color: var(--cp-line); }
        .moodle-dialogue-base .closebutton { color: var(--cp-ink); }
        .moodle-dialogue .moodle-dialogue-bd .content-lightbox { background-color: var(--cp-card); }
        .hover-tooltip-container .hover-tooltip { background-color: var(--cp-card); color: var(--cp-ink); border-color: var(--cp-line); } .hover-tooltip-container .hover-tooltip:after { border-top-color: var(--cp-card); }
        .popover { --bs-popover-bg: var(--cp-card); --bs-popover-body-color: var(--cp-ink); --bs-popover-border-color: var(--cp-line); --bs-popover-header-bg: var(--cp-raise); --bs-popover-header-color: var(--cp-ink); --bs-popover-arrow-border: var(--cp-line); }
        .toast { --bs-toast-bg: var(--cp-card); --bs-toast-color: var(--cp-ink); --bs-toast-header-bg: var(--cp-raise); --bs-toast-header-color: var(--cp-ink); }
        .nav-tabs { --bs-nav-tabs-border-color: var(--cp-line); --bs-nav-tabs-link-active-bg: var(--cp-card); --bs-nav-tabs-link-active-color: var(--cp-ink); --bs-nav-tabs-link-active-border-color: var(--cp-line); --bs-nav-tabs-link-hover-border-color: var(--cp-line); }
        .nav-pills { --bs-nav-pills-link-active-bg: var(--cp-fill); --bs-nav-pills-link-active-color: #fffaf2; }
        .secondary-navigation, .secondary-navigation .navigation, .moremenu .nav-tabs { background-color: transparent !important; border-color: var(--cp-line) !important; }
        .secondary-navigation .nav-link { color: var(--cp-ink) !important; background: transparent !important; }
        .secondary-navigation .nav-link:hover { background: var(--cp-raise) !important; }
        .secondary-navigation .nav-link.active { border-bottom-color: var(--cp-brand) !important; font-weight: 600; }
        .pagination { --bs-pagination-bg: var(--cp-card); --bs-pagination-color: var(--cp-ink); --bs-pagination-border-color: var(--cp-line); --bs-pagination-hover-bg: var(--cp-raise); --bs-pagination-hover-color: var(--cp-ink); --bs-pagination-active-bg: var(--cp-fill); --bs-pagination-active-border-color: var(--cp-fill); --bs-pagination-active-color: #fffaf2; --bs-pagination-disabled-bg: var(--cp-raise); --bs-pagination-disabled-color: var(--cp-soft); }
        .progress { --bs-progress-bg: var(--cp-line); --bs-progress-bar-bg: var(--cp-fill); }
        .drawer, .drawercontent, .drawerheader, [data-region="drawer"], .message-app, .popover-region-container { background-color: var(--cp-card) !important; color: var(--cp-ink); border-color: var(--cp-line) !important; }
        .courseindex .courseindex-item.pageitem { background-color: var(--cp-fill); } .courseindex .courseindex-item.pageitem a { color: #fffaf2; }
        .courseindex .courseindex-item:not(.pageitem):hover { background-color: var(--cp-raise); }
        .message-app .message.send { background-color: var(--cp-near-bg); } .message-app .message.received { background-color: var(--cp-raise); }
        .que .formulation { background-color: var(--cp-raise); color: var(--cp-ink); border-color: var(--cp-line); } .que .info { background-color: var(--cp-card); border-color: var(--cp-line); }
        .que .outcome, .que .comment { background-color: var(--cp-warn); color: var(--cp-ink); border-color: var(--cp-line); }
        .login-container { background-color: var(--cp-card) !important; }
        #page-footer { background-color: var(--cp-card) !important; color: var(--cp-ink); border-color: var(--cp-line); }
        .footer-dark, .footer-dark a { color: #fffaf2 !important; }
        hr { border-color: var(--cp-line); }
        .cp-no-bg { background-color: transparent !important; }
        .drawercontent, #page.drawers { scrollbar-color: var(--cp-line) transparent; }
      }
      html.cp-on.cp-dark {
        .btn-close { filter: invert(1) grayscale(1) brightness(2); }
        .fp-pathbar .fp-path-folder { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath fill='%23e2b27c' d='M0 2h4.5l1.5 1.5h6V11H0z'/%3E%3C/svg%3E"); }
        .assignfeedback_editpdf_widget .pageheader { ${LIGHT} color: var(--cp-ink); }   /* its tool icons are dark, so the bar stays light */
        img.texrender, img.equation, .filter_mathjaxloader_equation img { background: #f4e9da; border-radius: 4px; }
        /* colours typed into the page by a teacher: fixInlineColours() marks the ones that would be hard to read */
        .cp-recolour { color: var(--cp-dc) !important; }
        .cp-on-light { ${LIGHT} color: var(--cp-ink); } .cp-on-light a { color: #7a4b2a; }
      }

      /* ================= COURSE CARDS ================= */
      .cp-grid {
        --cp-cols: 3; display: flex !important; flex-flow: row wrap !important; justify-content: center !important;   /* three in a row, the rest centred under them */
        gap: 20px !important; margin: 0 !important; padding: 8px 2px 24px !important;
      }
      @media (max-width: 991px) { .cp-grid { --cp-cols: 2; } }
      @media (max-width: 599px) { .cp-grid { --cp-cols: 1; } }
      .cp-card {
        width: calc((100% - (var(--cp-cols) - 1) * 20px) / var(--cp-cols) - .1px) !important; min-width: 0 !important; max-width: none !important; margin: 0 !important; padding: 0 !important; flex: none !important;
        position: relative !important; display: flex !important; flex-direction: column !important; overflow: visible !important;
        border: 1px solid var(--cp-line) !important; border-radius: 14px !important; background: var(--cp-card) !important;
        box-shadow: none !important; transition: translate .28s cubic-bezier(.2,.8,.3,1), box-shadow .28s ease, border-color .28s ease;
      }
      .cp-card .dashboard-card-img, .cp-card .card-img, .cp-card .card-img-top,
      .cp-card .course-card-img, .cp-card [class*="-img"] { display: none !important; }
      /* the box around the cards has the same colour as the cards: leave it out, so the cards stand out */
      html.cp-on :is(.block, .card, .block_myoverview):has(.cp-grid) { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
      /* nothing inside a card may paint over its round corners */
      html.cp-on .cp-card :not(.cp-head, .dropdown-menu, .dropdown-menu *, .btn, .badge, .progress, .progress *) { background-color: transparent !important; }
      .cp-card .card { flex: 1; width: auto !important; height: auto !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; background: transparent !important; box-shadow: none !important; }
      .cp-head { position: relative; aspect-ratio: 16 / 7; flex: none; overflow: hidden; border-radius: 13px 13px 0 0; cursor: pointer; }
      .cp-head::before { content: ''; position: absolute; inset: 0; }
      /* a course without a photo gets its subject's own colours and pattern */
      .cp-pat.cp-head::before, .cp-pat .cp-hero-art::before { transition: background-position 1.6s ease, transform 1.6s ease; background: var(--pat) 0 0 / 130px 130px repeat, linear-gradient(135deg, var(--p1), var(--p2)); }
      .cp-photo.cp-head::before, .cp-photo .cp-hero-art::before { background: var(--photo) 50% var(--py, 50%) / cover no-repeat; }
      /* photos and patterns are shown in the theme's brown; a card's own colours come through on hover */
      .cp-head, .cp-hero-art { isolation: isolate; }
      .cp-head::after, .cp-hero-art::after {
        content: ''; position: absolute; inset: 0; background: #8a5630; mix-blend-mode: color; pointer-events: none; transition: opacity .5s ease;
      }
      .cp-card .card-body { padding: 12px 14px 14px !important; flex: 1; }
      .cp-card .coursename, .cp-card a.aalink {
        font-size: 1rem !important; font-weight: 700; line-height: 1.3; color: var(--cp-ink) !important; text-decoration: none !important; white-space: normal !important;
      }
      .cp-card .coursename { display: block !important; margin: 0 !important; }
      .cp-name { display: -webkit-box !important; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
      .cp-card .coursename:hover { color: var(--cp-brand) !important; }
      .cp-card .categoryname { display: none !important; }
      .cp-meta { display: block; margin-top: 3px; font-size: .84rem; line-height: 1.4; color: var(--cp-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .cp-card .card-footer { background: transparent !important; border: 0 !important; padding-top: 0 !important; }
      /* the three-dot menu sits in the corner, level with the course code, instead of on a row of its own */
      .cp-card.cp-has-menu .cp-meta { padding-right: 26px; }
      .cp-card.cp-has-menu .card-footer { padding: 0 !important; min-height: 0 !important; }
      .cp-menu { position: absolute !important; right: 6px; bottom: 7px; margin: 0 !important; z-index: 1; }
      .cp-menu .coursemenubtn { margin: 0 !important; }
      .cp-card:focus-within { z-index: 3; }
      .cp-card:has(.dropdown-menu.show) { z-index: 4; }   /* an open menu stays above the card below it */

      #cp-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 2px 6px; }
      .cp-chip {
        padding: 6px 13px; border: 1px solid var(--cp-line); border-radius: 9px; background: var(--cp-card); color: var(--cp-ink);
        cursor: pointer; font-size: .87rem; font-weight: 600;
      }
      .cp-chip:hover { border-color: var(--cp-brand); }
      .cp-chip.active { background: var(--cp-brand); border-color: var(--cp-brand); color: var(--cp-on-brand); }

      /* ================= TOP NAV (Home / Dashboard / My courses) ================= */
      nav.navbar { padding-top: 8px !important; align-items: center !important; }
      .primary-navigation, .primary-navigation .navigation, .primary-navigation .moremenu,
      .primary-navigation .moremenu .nav, .primary-navigation .nav { align-items: center !important; height: auto !important; }
      .primary-navigation .nav-item:not(.d-none) { display: flex !important; align-items: center !important; }
      /* the "More" overflow button is not needed */
      .primary-navigation li.nav-item.dropdownmoremenu, .primary-navigation li.nav-item[data-region="morebutton"] { display: none !important; }
      .primary-navigation .nav-link {
        display: inline-flex !important; align-items: center; height: auto !important;
        padding: 6px 13px !important; margin: 0 3px !important; border: 0 !important; border-radius: 9px !important;
        background: transparent !important; color: var(--cp-ink) !important; font-size: .92rem !important; font-weight: 600 !important; line-height: 1.4 !important;
        text-decoration: none !important;
      }
      .primary-navigation .nav-link:hover, .primary-navigation .nav-link:focus { background: var(--cp-raise) !important; }
      .primary-navigation .nav-link.active, .primary-navigation .nav-link[aria-current="true"],
      .primary-navigation .nav-link.active:hover, .primary-navigation .nav-link.active:focus { background: var(--cp-brand) !important; color: var(--cp-on-brand) !important; }
      /* remove Moodle's own underline marker on the active link */
      .primary-navigation .nav-link.active:not(.dropdown-toggle)::before,
      .primary-navigation .nav-link.active:not(.dropdown-toggle)::after { display: none !important; }

      /* ================= THEME BUTTON ================= */
      #cp-theme-btn {
        position: fixed; right: 18px; bottom: 18px; z-index: 99999; width: 46px; height: 46px; border: 1px solid var(--cp-line); border-radius: 50%;
        cursor: pointer; background: var(--cp-card); color: var(--cp-ink); font-size: 21px; line-height: 1; box-shadow: 0 6px 18px rgba(var(--cp-shadow), .35);
      }
      #cp-theme-btn:hover { background: var(--cp-raise); }
      /* the site's own round buttons use the same corner: stack them above the theme button */
      html.cp-on .scrollUp {
        right: 18px; bottom: 74px; box-sizing: border-box; width: 46px; height: 46px; line-height: 1; font-size: 21px; border: 1px solid var(--cp-line);
        background: var(--cp-card); color: var(--cp-ink); box-shadow: 0 6px 18px rgba(var(--cp-shadow), .35);
      }
      /* its arrow is drawn here: the site's icon font can fail and leave an empty box */
      html.cp-on .scrollUp::before {
        content: '' !important; display: block; width: 20px; height: 20px; background: currentColor;
        mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 20V5M5 12l7-7 7 7'/%3E%3C/svg%3E") center / contain no-repeat;
      }
      html.cp-on body.scrolled .scrollUp { transition: visibility 0s, opacity .7s ease .1s, scale .2s cubic-bezier(.2,.8,.3,1), box-shadow .2s ease, background-color .15s ease; }
      @media (hover: hover) { html.cp-on .scrollUp:hover { background: var(--cp-raise); scale: 1.05; box-shadow: var(--cp-pop); } }
      html.cp-on .scrollUp:active { scale: .98; }
      html.cp-on body:not(.hasstickyfooter) .btn-footer-popover { bottom: 74px; }
      html.cp-on body:has(.btn-footer-popover) .scrollUp { bottom: 130px; }
      @media (prefers-reduced-motion: reduce) { html.cp-on body .scrollUp { scale: none !important; transition: none !important; } }

      /* ================= COURSE PAGE: safety reset (no card grid inside a course) ================= */
      body.path-course-view .cp-grid, body.path-mod .cp-grid,
      body[id^="page-course-view"] .cp-grid, body[id^="page-mod-"] .cp-grid {
        display: block !important; padding: 0 !important; gap: 0 !important; grid-template-columns: none !important;
      }
      ${bm('.cp-head')}, ${bm('#cp-chips')} { display: none !important; }

      /* ================= COURSE PAGE: LAYOUT / ZOOM ================= */
      ${bm('#region-main')} { zoom: var(--cp-zoom, .9); max-width: 1180px; margin: 0 auto !important; line-height: 1.55; }

      /* ---------- course banner ---------- */
      .cp-hero {
        display: flex; overflow: hidden; margin: 6px 0 22px; border: 1px solid var(--cp-line); border-radius: 16px;
        background: var(--cp-card); color: var(--cp-ink); animation: cp-pop .4s ease both;
      }
      .cp-hero.cp-hero-out { width: min(1180px, calc(100% - 48px)); margin: 16px auto 10px; zoom: var(--cp-zoom, .9); }
      .cp-hero-body { flex: 1; min-width: 0; padding: 20px 24px; }
      .cp-hero-art { position: relative; flex: 0 0 42%; min-height: 150px; overflow: hidden; }
      .cp-hero-art::before { content: ''; position: absolute; inset: 0; }
      .cp-hero-crumbs { font-size: .87rem; color: var(--cp-soft); }
      .cp-hero-crumbs a { color: var(--cp-soft) !important; text-decoration: none !important; }
      .cp-hero-crumbs a:hover { color: var(--cp-link) !important; text-decoration: underline !important; }
      .cp-hero-crumbs span { margin: 0 6px; }
      .cp-hero-title { margin: 2px 0 10px; font-size: 1.7rem; font-weight: 700; line-height: 1.2; }
      .cp-hero-facts { display: flex; flex-wrap: wrap; gap: 4px 20px; font-size: .87rem; color: var(--cp-soft); }
      .cp-hero-facts b { color: var(--cp-ink); font-weight: 700; }
      /* Moodle's own photo header is replaced by the banner */
      .cp-hdr-hidden { display: none !important; }
      .cp-nophoto, .cp-nophoto::before, .cp-nophoto::after { background-image: none !important; }
      .cp-nophoto > img, .cp-nophoto > picture, .cp-nophoto > video { display: none !important; }

      /* ---------- weeks ---------- */
      ${course} li.section.course-section {
        margin: 0 0 20px !important; padding: 0 !important; border: 1px solid var(--cp-line) !important; border-radius: 16px !important; background: var(--cp-card) !important;
      }
      body.path-course-view:not(.editing) .course-content li.section.course-section { overflow: hidden; }
      ${course} .section-item { margin: 0 !important; padding: 0 !important; border: 0 !important; background: transparent !important; }
      ${course} .course-section-header { margin: 0 !important; padding: 9px 16px !important; border-radius: 15px 15px 0 0 !important; background: var(--cp-raise) !important; }
      ${course} .course-section-header, ${course} .course-section-header a, ${course} .course-section-header h3,
      ${course} .course-section-header .sectionname, ${course} .course-section-header .icons-collapse-expand {
        color: var(--cp-ink) !important; text-decoration: none !important;
      }
      ${course} .course-section-header .sectionname { margin: 0 !important; font-size: 1rem !important; font-weight: 700 !important; }
      ${course} .course-section-header .icons-collapse-expand, ${course} .course-section-header .btn-icon { background: transparent !important; border-radius: 9px !important; }
      ${course} li.section.current .course-section-header { background: var(--cp-brand) !important; }
      ${course} li.section.current .course-section-header, ${course} li.section.current .course-section-header a, ${course} li.section.current .course-section-header h3,
      ${course} li.section.current .course-section-header .sectionname, ${course} li.section.current .course-section-header .icons-collapse-expand { color: var(--cp-on-brand) !important; }
      ${course} li.section.current::before { display: none !important; }
      .cp-secbadge { flex: none; margin-right: 9px; font-weight: 700; white-space: nowrap; color: inherit; }
      .cp-now { flex: none; margin-left: 10px; font-size: .82rem; font-weight: 600; white-space: nowrap; }
      ${course} .summarytext { padding: 10px 16px; }

      /* ---------- activities ---------- */
      ${course} li.activity {
        margin: 0 !important; padding: 9px 16px !important; border: 0 !important; border-top: 1px solid var(--cp-line) !important; border-radius: 0 !important; background: transparent !important;
      }
      ${course} li.activity:not(.modtype_label):hover { background: var(--cp-raise) !important; }
      ${course} li.activity .activity-item { padding: 0 !important; border: 0 !important; background: transparent !important; }
      ${course} li.activity .activityname a { font-weight: 600; color: var(--cp-ink) !important; }
      ${course} li.activity .activityname a:hover { color: var(--cp-link) !important; }
      /* emoji replaces the tiny activity icon */
      ${course} li.activity:not(.modtype_label) .activityiconcontainer {
        display: flex; align-items: center; justify-content: center; width: 42px; height: 42px; padding: 0 !important;
        border: 1px solid var(--cp-line) !important; border-radius: 11px; background: var(--cp-raise) !important;
      }
      ${course} li.activity:not(.modtype_label) .activityiconcontainer img,
      ${course} li.activity:not(.modtype_label) .activityiconcontainer .activityicon { display: none !important; }
      ${course} li.activity:not(.modtype_label) .activityiconcontainer::before { content: var(--e, '📌'); font-size: 21px; line-height: 1; }
      ${course} li.modtype_assign { --e: '📝'; } ${course} li.modtype_resource { --e: '📄'; } ${course} li.modtype_folder { --e: '📁'; }
      ${course} li.modtype_url { --e: '🔗'; } ${course} li.modtype_page { --e: '📃'; } ${course} li.modtype_quiz { --e: '🧠'; }
      ${course} li.modtype_forum { --e: '💬'; } ${course} li.modtype_book { --e: '📖'; } ${course} li.modtype_lesson { --e: '🎓'; }
      ${course} li.modtype_h5pactivity { --e: '🎯'; } ${course} li.modtype_zoom, ${course} li.modtype_bigbluebuttonbn { --e: '🎥'; }
      ${course} li.modtype_attendance { --e: '✅'; } ${course} li.modtype_choice, ${course} li.modtype_feedback { --e: '🗳️'; }
      ${course} li.cp-done { --e: '✅'; }
      ${course} li.cp-done:not(.modtype_label) { background: var(--cp-good) !important; }

      /* ---------- due dates ---------- */
      [data-region="activity-dates"] div:has(> .cp-due) { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
      .cp-due { margin-left: auto; padding: 3px 10px; border-radius: 7px; font-size: .8rem; font-weight: 700; line-height: 1.4; white-space: nowrap; background: var(--cp-near-bg); color: var(--cp-ink); }
      .cp-due.hot, .cp-due.draft { background: var(--cp-hot-bg); color: var(--cp-on-hot); }
      .cp-due.later, .cp-due.past { background: transparent; box-shadow: inset 0 0 0 1px var(--cp-line); color: var(--cp-soft); }
      .cp-due.done { background: var(--cp-ok-bg); color: #fff; }
      .cp-due.miss { background: var(--cp-late-bg); color: #fff; }

      /* ================= ASSIGNMENT PAGE ================= */
      body.path-mod-assign td.submissionstatussubmitted, body.path-mod-assign td.earlysubmission { background: var(--cp-ok-bg) !important; color: #fff !important; font-weight: 700; }
      body.path-mod-assign td.latesubmission { background: var(--cp-late-bg) !important; color: #fff !important; font-weight: 700; }
      body.path-mod-assign td.submissionstatusdraft { background: var(--cp-hot-bg) !important; color: var(--cp-on-hot) !important; font-weight: 700; }
      .cp-banner { display: flex; align-items: center; gap: 15px; margin: 12px 0 18px; padding: 15px 18px; border-radius: 14px; font-size: .94rem; animation: cp-pop .4s ease both; }
      .cp-banner.submitted { background: var(--cp-ok-bg); color: #fff; } .cp-banner.draft { background: var(--cp-hot-bg); color: var(--cp-on-hot); } .cp-banner.none { background: var(--cp-late-bg); color: #fff; }
      .cp-banner-icon { flex: none; font-size: 28px; line-height: 1; }
      .cp-banner-title { font-size: 1.12rem; font-weight: 700; }

      /* ---------- zoom ---------- */
      #cp-zoom {
        position: fixed; right: 74px; bottom: 22px; z-index: 99999; display: flex; align-items: center; gap: 2px; padding: 3px; border: 1px solid var(--cp-line); border-radius: 999px;
        background: var(--cp-card); color: var(--cp-ink); box-shadow: 0 6px 18px rgba(var(--cp-shadow), .35); font: 600 12px/1 ${FONT};
      }
      #cp-zoom button { width: 30px; height: 30px; border: 0; border-radius: 50%; background: transparent; color: inherit; cursor: pointer; font-size: 16px; }
      #cp-zoom button:hover { background: var(--cp-raise); }
      #cp-zoom .cp-zoom-now { width: auto; min-width: 46px; padding: 0 4px; border-radius: 15px; font: inherit; }
      @keyframes cp-pop { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }

      /* ================= DEADLINE PANEL ================= */
      .cp-alert {
        position: fixed; top: 76px; right: 18px; z-index: 99998; display: flex; flex-direction: column; overflow: hidden;
        width: min(400px, calc(100vw - 36px)); max-height: min(72vh, 680px); border: 1px solid var(--cp-line); border-radius: 16px;
        background: var(--cp-card); color: var(--cp-ink); box-shadow: 0 14px 34px rgba(var(--cp-shadow), .4); animation: cp-pop .4s ease both;
      }
      .cp-alert button { font: inherit; color: inherit; cursor: pointer; }
      .cp-alert:focus { outline: none; } .cp-alert :focus-visible { outline: 2px solid var(--cp-brand) !important; outline-offset: -2px; }
      .cp-alert [data-tone="late"] { --tone: var(--cp-late); }
      .cp-alert [data-tone="hot"]  { --tone: var(--cp-hot);  --mark: var(--cp-mark-hot); }
      .cp-alert [data-tone="near"] { --tone: var(--cp-near); --mark: var(--cp-mark-near); }
      .cp-alert [data-tone="far"]  { --tone: var(--cp-far);  --mark: var(--cp-mark-far); }
      .cp-alert [data-tone="none"] { --tone: var(--cp-soft); }
      .cp-al-head { display: flex; align-items: flex-start; gap: 4px; padding: 15px 12px 11px 18px; }
      .cp-al-title { flex: 1; font-size: 1.16rem; font-weight: 700; line-height: 1.3; }
      .cp-al-title small { display: block; font-size: .84rem; font-weight: 400; color: var(--cp-soft); }
      .cp-alert .cp-al-tool { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 9px; background: none; }
      .cp-alert .cp-al-tool:hover { background: var(--cp-raise); }
      .cp-al-tool svg, .cp-alert-btn svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

      /* two weeks at a glance: one block per piece of work */
      .cp-al-days { flex: none; display: grid; grid-template-columns: repeat(14, 1fr); padding: 0 12px 10px; border-bottom: 1px solid var(--cp-line); }
      .cp-alert .cp-al-day {
        display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 3px;
        height: 74px; min-width: 0; padding: 0 0 4px; border: 0; border-radius: 7px; background: none; line-height: 1.15;
      }
      .cp-alert button.cp-al-day:hover, .cp-alert .cp-al-day[data-today] { background: var(--cp-raise); }
      .cp-al-day i { display: block; width: 14px; height: 6px; border-radius: 2px; background: var(--mark); }
      .cp-al-day b { font: 600 .92rem/1.1 ${NUM}; }
      .cp-al-day span { font-size: .75rem; color: var(--cp-soft); }
      div.cp-al-day b { font-weight: 400; color: var(--cp-soft); }

      .cp-al-list { flex: 1; min-height: 0; overflow: auto; padding: 2px 8px 10px; scrollbar-width: thin; scrollbar-color: var(--cp-line) transparent; }
      .cp-al-group { margin: 13px 10px 2px; font-size: .85rem; font-weight: 600; color: var(--cp-soft); }
      .cp-al-row { display: flex; gap: 12px; padding: 8px 10px; border-radius: 10px; color: var(--cp-ink) !important; text-decoration: none !important; }
      .cp-al-row:hover { background: var(--cp-raise); }
      .cp-al-row.cp-al-flash { background: var(--cp-near-bg); }
      .cp-al-left { flex: none; width: 62px; color: var(--tone); font: 600 1.18rem/1.25 ${NUM}; }
      .cp-al-left small { display: block; font: 400 .76rem/1.2 ${FONT}; }
      .cp-al-mid { flex: 1; min-width: 0; }
      .cp-al-name {
        font-size: .95rem; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere;
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      }
      .cp-al-sub { display: flex; justify-content: space-between; gap: 10px; margin-top: 2px; font-size: .84rem; line-height: 1.4; color: var(--cp-soft); }
      .cp-al-sub time { flex: none; }
      .cp-al-draft { font-size: .84rem; color: var(--cp-hot); }
      .cp-alert .cp-al-hide { flex: none; align-self: center; padding: 4px 8px; border: 1px solid var(--cp-line); border-radius: 7px; background: none; font-size: .8rem; }
      .cp-alert .cp-al-hide:hover { background: var(--cp-near-bg); }
      .cp-alert .cp-al-unhide { margin: 6px 10px 4px; }
      .cp-al-msg { padding: 14px 10px; font-size: .95rem; }
      .cp-al-msg p { margin: 4px 0 0; color: var(--cp-soft); font-size: .88rem; }
      .cp-al-note { margin: 12px 10px 4px; font-size: .84rem; line-height: 1.45; color: var(--cp-soft); }
      .cp-al-foot { flex: none; padding: 10px 12px 12px; border-top: 1px solid var(--cp-line); }
      .cp-alert .cp-al-foot button { width: 100%; padding: 10px 12px; border: 0; border-radius: 10px; background: var(--cp-brand); color: var(--cp-on-brand); font-size: .92rem; font-weight: 600; }
      .cp-alert .cp-al-foot button:hover { background: var(--cp-brand-hi); }

      /* ---------- deadline button (top bar, next to the bell) ---------- */
      .cp-alert-btn {
        position: relative; display: inline-flex; align-items: center; justify-content: center; flex: none; width: 40px; height: 40px; margin: 0 6px; padding: 0;
        border: 1px solid var(--cp-line); border-radius: 50%; background: var(--cp-raise); color: var(--cp-ink); cursor: pointer;
      }
      .cp-alert-btn:hover { border-color: var(--cp-brand); }
      .cp-alert-btn.on { background: var(--cp-brand); border-color: var(--cp-brand); color: var(--cp-on-brand); }
      .cp-alert-btn-fixed { position: fixed; top: 12px; right: 96px; margin: 0; z-index: 99997; }
      .cp-al-badge {
        position: absolute; top: -5px; right: -5px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
        background: var(--cp-late-bg); color: #fff; font: 700 11px/18px ${FONT}; text-align: center; display: none;
      }
      .cp-al-badge.show { display: block; }

      /* ================= HOME PAGE ================= */
      /* the original sections are read by buildHome() and replaced; if that fails they stay */
      body#page-site-index:not(.cp-home-off) :is(#navnarhy_top, #slider1, #block01, #block02, #block20) { display: none !important; }
      body.cp-has-home #navbarhy { position: sticky !important; top: 0 !important; width: 100% !important; z-index: 1030; }
      body.cp-has-home #navbarhy > nav.navbar { position: static !important; min-height: 64px; padding: 6px 0 !important; border-width: 0 0 1px !important; border-style: solid !important; box-shadow: none !important; }
      .cp-home-logo { display: flex; flex: none; margin-right: 18px; } .cp-home-logo img { height: 52px; width: auto; }
      html:not(.cp-dark) .cp-home-logo img { filter: brightness(.7) saturate(1.1); }                 /* pale gold on cream is hard to read */
      body.cp-has-home #navbarhy .nav-link { display: inline-flex; align-items: center; padding: 6px 13px !important; margin: 0 2px; border-radius: 9px; font-size: .95rem !important; font-weight: 600 !important; line-height: 1.4; }
      body.cp-has-home #navbarhy .nav-link:hover { background: var(--cp-raise); }

      .cp-home { display: block; width: min(1180px, 100% - 48px); margin: 24px auto 0; color: var(--cp-ink); font-family: ${FONT}; }
      .cp-home h1, .cp-home h2 { margin: 0; color: var(--cp-ink); font-weight: 700; letter-spacing: -.01em; }
      .cp-home h1 { font-size: clamp(1.5rem, 1.1rem + 1.6vw, 2.1rem); line-height: 1.2; }
      .cp-home h2 { font-size: 1.3rem; line-height: 1.3; }
      .cp-home ul { list-style: none; margin: 0; padding: 0; }
      .cp-home p { margin: 0; color: var(--cp-soft); }

      /* real campus photos: own colours, only dimmed a little */
      .cp-home-photo { position: relative; height: clamp(190px, 27vw, 340px); overflow: hidden; border-radius: 18px; }
      .cp-home-photo::before, .cp-home-photo::after { content: ''; position: absolute; inset: 0; }
      .cp-home-photo::before { background: var(--campus) 50% 58% / cover no-repeat; transition: transform 1.6s ease; }
      .cp-home-photo::after { background: #1a0f08; opacity: .2; transition: opacity .5s ease; }
      html.cp-dark .cp-home-photo::after { opacity: .38; }
      .cp-home-desk {
        position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 18px 28px; align-items: center;
        padding: 24px 28px 26px; border: 1px solid var(--cp-line); border-radius: 18px; background: var(--cp-card);
      }
      /* photo and greeting are one card: same width, nothing covers the photo */
      .cp-home-photo:not(:last-child) { border-radius: 18px 18px 0 0; } .cp-home-photo + .cp-home-desk { border-top: 0; border-radius: 0 0 18px 18px; }
      .cp-home-hello p { margin-top: 4px; } .cp-home-hello .cp-home-next { min-height: 3em; margin-top: 8px; line-height: 1.5; }
      .cp-home-next a { color: var(--cp-link); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
      @media (min-width: 992px) { .cp-home .btn.cp-home-guide { display: none; } }
      .cp-home-search { display: flex; gap: 8px; margin: 0; } .cp-home-search .form-control { flex: 1; min-width: 0; height: 44px; border-radius: 9px; background: var(--cp-raise); }
      .cp-home-acts { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 10px; }
      .cp-home .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 8px 16px; border-radius: 9px; font-size: .95rem; font-weight: 600; letter-spacing: 0; text-transform: none; }
      .cp-home .btn-sm { min-height: 36px; padding: 5px 13px; font-size: .88rem; }

      .cp-home-sec { margin-top: 44px; }
      .cp-home-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 6px; }
      .cp-home #cp-chips { display: none; }                                    /* the filters belong to My courses */
      .cp-home .cp-grid { padding-bottom: 0 !important; }

      .cp-home-links { display: grid !important; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 14px !important; }
      .cp-home-link {
        display: flex; align-items: center; gap: 16px; height: 100%; padding: 16px 18px; border: 1px solid var(--cp-line); border-radius: 14px;
        background: var(--cp-card); color: var(--cp-ink) !important; text-decoration: none !important;
        transition: translate .28s cubic-bezier(.2,.8,.3,1), box-shadow .28s ease, border-color .28s ease;
      }
      .cp-home-icon { flex: none; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 10px; background: var(--cp-near-bg); color: var(--cp-brand); transition: background-color .28s ease, color .28s ease; }
      .cp-home-icon svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
      .cp-home-text { min-width: 0; } .cp-home-text strong { display: block; font-size: 1.02rem; line-height: 1.35; }
      .cp-home-text span { display: block; margin-top: 2px; font-size: .9rem; line-height: 1.45; color: var(--cp-soft); }

      .cp-home-foot { margin-top: 56px; padding: 30px 0 96px; border-top: 1px solid var(--cp-line); font-size: .92rem; line-height: 1.55; }
      .cp-home-cols { display: grid; grid-template-columns: 1.3fr 1fr 1.3fr; gap: 28px 40px; }
      .cp-home-foot h2 { margin-bottom: 10px; font-size: 1rem; } .cp-home-foot li { padding: 3px 0; color: var(--cp-soft); }
      .cp-home-foot a { color: var(--cp-link); text-decoration: none; } .cp-home-foot a:hover { text-decoration: underline; }
      .cp-home-base { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 24px; margin-top: 26px; padding-right: 64px; font-size: .86rem; }
      .cp-home-base ul { display: flex; flex-wrap: wrap; gap: 4px 18px; }
      .cp-home a:focus-visible, .cp-home .btn:focus-visible { outline: 3px solid var(--cp-brand); outline-offset: 2px; }
      @media (max-width: 767px) {
        .cp-home { width: calc(100% - 28px); margin-top: 14px; }
        .cp-home-desk { grid-template-columns: minmax(0, 1fr); padding: 18px; }
        .cp-home-acts .btn { flex: 1 1 100%; } .cp-home-links { grid-template-columns: minmax(0, 1fr); }
        .cp-home-cols { grid-template-columns: minmax(0, .72fr) minmax(0, 1fr); gap: 24px 20px; } .cp-home-cols > :first-child { grid-column: 1 / -1; }
        .cp-home-foot li { padding: 6px 0; overflow-wrap: anywhere; } .cp-home-foot a[href^="tel:"] { white-space: nowrap; }
        .cp-home-logo { margin-right: auto; } .cp-home-logo img { height: 36px; }
      }
      @media (hover: hover) {
        .cp-home-photo:hover::before { transform: scale(1.05); } .cp-home-photo:hover::after { opacity: 0; }
        .cp-home-link:hover { translate: 0 -5px; border-color: var(--cp-mark-near); box-shadow: var(--cp-lift); }
        .cp-home-link:hover .cp-home-icon { background: var(--cp-brand); color: var(--cp-on-brand); }
      }
      @media (prefers-reduced-motion: reduce) { .cp-home-photo::before, .cp-home-photo::after, .cp-home-link, .cp-home-icon { transition: none !important; transform: none !important; translate: none !important; } }

      /* ================= HIDE THE TOP BAR ================= */
      :is(#navbarhy, nav.navbar.fixed-top:not(#navbarhy *)) { transition: translate .28s cubic-bezier(.2,.8,.3,1), margin-bottom .28s cubic-bezier(.2,.8,.3,1), visibility 0s; }
      #page.drawers { transition: all .2s, margin-top .28s cubic-bezier(.2,.8,.3,1); }
      html.cp-on body > button#cp-bar-btn {
        position: fixed; top: calc(var(--cp-bar-h, 70px) - 1px); left: calc(50% - 22px); z-index: 1029; display: grid; place-items: center; width: 44px; height: 16px; padding: 0;
        border: 1px solid var(--cp-line); border-top: 0; border-radius: 0 0 9px 9px; background: var(--cp-card); color: var(--cp-soft); cursor: pointer; transform-origin: top;
        transition: top .28s cubic-bezier(.2,.8,.3,1), scale .2s cubic-bezier(.2,.8,.3,1), box-shadow .2s ease, background-color .15s ease, color .15s ease;
      }
      html.cp-on body > button#cp-bar-btn:hover { background: var(--cp-raise); color: var(--cp-ink); }
      #cp-bar-btn svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; transition: rotate .28s ease; }
      #cp-bar-btn::after { content: ''; position: absolute; inset: 0 -8px -10px; }      /* easier to hit than it looks */
      html.cp-nobar {
        :is(#navbarhy, nav.navbar.fixed-top:not(#navbarhy *)) { translate: 0 -110%; visibility: hidden; transition-delay: 0s, 0s, .28s; }
        body.cp-has-home #navbarhy { margin-bottom: -64px; }
        #page, #page.drawers { margin-top: 0 !important; }
        /* the site leaves 70px for the bar in these places too */
        .drawer-left, .drawer-right, [data-region="right-hand-drawer"].drawer { top: 0 !important; height: 100vh !important; }
        .hasstickyfooter :is(.drawer-left, .drawer-right) { height: calc(100vh - 80px) !important; }
        &.cp-on .gradingtable thead tr, &.cp-on .gradeparent tr.heading { top: 0 !important; }
        .cp-alert { top: 28px; }
        &.cp-on body > button#cp-bar-btn { top: 0; }
        #cp-bar-btn svg { rotate: 180deg; }
      }
      @media print { #cp-bar-btn { display: none !important; } }
      @media (prefers-reduced-motion: reduce) { #navbarhy, nav.navbar.fixed-top, #page.drawers, #cp-bar-btn, #cp-bar-btn svg { transition: none !important; } }

      /* ================= KEYBOARD AND TOUCH ================= */
      html.cp-on :is(.cp-chip, .cp-alert-btn, #cp-bar-btn, #cp-theme-btn, #cp-zoom button, .cp-card a, .cp-hero a, .primary-navigation .nav-link, #navbarhy .nav-link):focus-visible {
        outline: 3px solid var(--cp-brand) !important; outline-offset: 2px; box-shadow: none;
      }
      /* fingers need bigger targets than a mouse */
      @media (pointer: coarse) {
        .cp-chip { min-height: 44px; } #cp-zoom button { min-width: 44px; height: 44px; }
        .cp-alert .cp-al-tool { width: 44px; height: 44px; } .cp-alert .cp-al-hide { min-height: 44px; padding: 4px 12px; }
        .cp-home .btn-sm { min-height: 44px; }
      }

      /* ================= HOVER ================= */
      .cp-alert .cp-al-foot button { --cp-grow: 1.015; }
      html.cp-on :is(.btn:not(.btn-link, .icons-collapse-expand), .primary-navigation .nav-link, .cp-has-home #navbarhy .nav-link, .cp-chip, .cp-alert-btn, #cp-bar-btn, #cp-theme-btn, #cp-zoom button, .cp-alert button) {
        transition: scale .2s cubic-bezier(.2,.8,.3,1), box-shadow .2s ease, background-color .15s ease, border-color .15s ease, color .15s ease;
      }
      @media (hover: hover) {
        .cp-card:hover { z-index: 2; translate: 0 -6px; border-color: var(--cp-mark-near) !important; box-shadow: var(--cp-lift) !important; }
        .cp-card:hover .cp-head::after { opacity: 0; }
        .cp-card:hover::after { content: ''; position: absolute; left: 0; right: 0; top: 100%; height: 8px; }       /* fills the gap under a lifted card, so it does not flicker at the edge */
        .cp-pat.cp-head:hover::before, .cp-card:hover .cp-pat.cp-head::before, .cp-hero.cp-pat:hover .cp-hero-art::before { background-position: 46px 24px, 0 0; }
        .cp-card:hover .cp-photo.cp-head::before, .cp-hero.cp-photo:hover .cp-hero-art::before { transform: scale(1.08); background-position: 75% var(--py, 50%); }
        html.cp-on :is(.btn:not(.btn-link, .icons-collapse-expand), .primary-navigation .nav-link, .cp-has-home #navbarhy .nav-link, .cp-chip, .cp-alert-btn, #cp-bar-btn, #cp-theme-btn, #cp-zoom button, .cp-alert button):hover:not(:disabled, .disabled) {
          scale: var(--cp-grow, 1.05); box-shadow: var(--cp-pop);
        }
        html.cp-on .navbar .popover-region-toggle:hover, html.cp-on .btn.icons-collapse-expand:hover { scale: 1.1; }
      }
      html.cp-on :is(.btn:not(.btn-link), .primary-navigation .nav-link, .cp-has-home #navbarhy .nav-link, .cp-chip, .cp-alert-btn, #cp-bar-btn, #cp-theme-btn, #cp-zoom button, .cp-alert button):active:not(:disabled, .disabled) { scale: .98; }

      @media (max-width: 620px) { .cp-hero { flex-direction: column-reverse; } .cp-hero-art { flex: none; height: 120px; min-height: 0; } }
      @media (prefers-reduced-motion: reduce) {
        .cp-hero, .cp-alert, .cp-banner { animation: none !important; }
        .cp-card, .cp-head::before, .cp-head::after, .cp-hero-art::before, .cp-hero-art::after, .btn, .nav-link, .cp-chip, .cp-alert-btn, #cp-bar-btn, #cp-theme-btn, #cp-zoom button, .cp-alert button { translate: none !important; scale: none !important; transform: none !important; transition: none !important; }
      }
    `;
  }

  // the look goes on before the page is drawn, so there is no flash of the old colours
  function paintTheme(dark) {
    const root = document.documentElement;
    root.classList.add('cp-on');
    root.classList.toggle('cp-dark', dark);
    try { root.classList.toggle('cp-nobar', localStorage.getItem('cp-bar-hidden') === '1'); } catch (e) { /* ignore */ }
    root.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
    let st = document.getElementById('cp-style');
    if (!st) { st = document.createElement('style'); st.id = 'cp-style'; st.textContent = uiCss(); }
    (document.head || root).append(st);                                            // always last, so it wins over the site's own styles
  }
  function unpaintTheme() {
    const st = document.getElementById('cp-style');
    if (st) st.remove();
    document.documentElement.classList.remove('cp-on', 'cp-dark', 'cp-nobar');
    document.documentElement.removeAttribute('data-bs-theme');
  }

  // Text a teacher coloured by hand was chosen for a white page. In dark mode, too-dark text is lightened (same hue)
  // and a light highlight keeps dark text on it.
  let colourCtx = null;
  function rgbOf(value) {
    if (!value) return null;
    colourCtx = colourCtx || document.createElement('canvas').getContext('2d');
    colourCtx.fillStyle = '#010203';
    colourCtx.fillStyle = value;
    const s = colourCtx.fillStyle;
    if (s === '#010203') return null;                                              // not a colour (inherit, var(...))
    if (s[0] === '#') return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)).concat(1);
    const m = s.match(/[\d.]+/g);
    return m ? m.map(Number) : null;
  }
  const lum = (c) => c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  function fixInlineColours() {
    const main = document.querySelector('#region-main');
    if (!main) return;
    main.querySelectorAll('[style*="color"]:not([data-cp-c]), [style*="background"]:not([data-cp-c]), font[color]:not([data-cp-c]), [bgcolor]:not([data-cp-c])').forEach((n) => {
      n.dataset.cpC = '1';
      if (n.closest('.editor_atto, .tox, [contenteditable="true"]')) return;
      const bg = rgbOf(n.style.backgroundColor || n.getAttribute('bgcolor'));
      if (bg && (bg.length < 4 || bg[3] > 0.3)) {
        const plain = lum(bg) > 0.8 && Math.max(...bg.slice(0, 3)) - Math.min(...bg.slice(0, 3)) < 12;
        if (!plain || n.closest('.cp-on-light') || n.parentElement.closest('#region-main [style*="background"]:not(.cp-no-bg), #region-main [bgcolor]')) { if (lum(bg) > 0.3) n.classList.add('cp-on-light'); return; }
        n.classList.add('cp-no-bg');                                               // white behind pasted text: let the page show through
      }
      const fg = rgbOf(n.style.color || (n.tagName === 'FONT' && n.getAttribute('color')));
      if (!fg || n.closest('.cp-on-light')) return;
      const CARD = 0.035;                                                          // brightness of the dark theme's lightest surface
      let c = fg.slice(0, 3), i = 0;
      if ((lum(c) + 0.05) / (CARD + 0.05) >= 4.5) return;
      n.classList.add('cp-recolour');
      if (Math.max(...c) - Math.min(...c) < 30) { n.style.setProperty('--cp-dc', 'var(--cp-ink)'); return; }      // black or grey: normal text colour
      while ((lum(c) + 0.05) / (CARD + 0.05) < 4.5 && i++ < 20) c = c.map((v, k) => Math.round(v + ([255, 244, 230][k] - v) * 0.12));
      n.style.setProperty('--cp-dc', `rgb(${c.join(',')})`);
    });
  }

  /* =====================================================
     MAKEOVER UI (only on Moodle pages)
  ===================================================== */
  function initUI() {
    /* =====================================================
       PAGE TYPE
    ===================================================== */
    const body = document.body;
    const root = document.documentElement;
    const isInsideCourse =
      /^page-(course-view|mod-|course-edit|course-modedit)/.test(body.id) ||
      body.classList.contains('path-course-view') ||
      body.classList.contains('path-mod');
    const isMyCourses = /^page-my-(courses|index)$/.test(body.id) || /\/my\/(courses\.php)?\/?$/.test(location.pathname);
    // cards only on pages that really list courses (not the calendar, grades, messages...)
    const enableCards = !isInsideCourse && (isMyCourses || /^page-(site-index|course-index|course-search)/.test(body.id));
    const isCourse = body.classList.contains('path-course-view') || /^page-course-view/.test(body.id);
    const isMod = body.classList.contains('path-mod') || /^page-mod-/.test(body.id);
    const isAssign = body.classList.contains('path-mod-assign') || /^page-mod-assign/.test(body.id);

    // The course page opens each dated assignment's page in the background (same request your browser makes
    // when you click it) to learn whether you have submitted. Set to false to turn that off: statuses then
    // only update when you visit an assignment page yourself.
    const CHECK_SUBMISSIONS = true;

    // My courses opens the deadline panel by itself only when something is overdue or due within this many days.
    // The number on the clock button always shows how many are pending.
    const AUTO_OPEN_DAYS = 3;

    /* =====================================================
       DARK MODE TOGGLE (remembered between visits)
    ===================================================== */
    let dark = isDarkSite();
    const btn = document.createElement('button');
    btn.id = 'cp-theme-btn';
    btn.type = 'button';
    const applyTheme = () => {
      paintTheme(dark);
      btn.textContent = dark ? '☀️' : '🌙';
      btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      btn.setAttribute('aria-label', btn.title);
      if (GM_getValue(DARK_KEY) !== dark) GM_setValue(DARK_KEY, dark);
    };
    btn.onclick = () => { dark = !dark; try { localStorage.setItem('cp-dark-mode', dark ? '1' : '0'); } catch (e) { /* ignore */ } applyTheme(); };
    document.body.appendChild(btn);
    applyTheme();
    /* =====================================================
       SUBJECT THEMES
       Every subject gets its own seamless pattern (drawn from line icons that fit the subject),
       its own colours and its own emoji. Covers every MSA faculty:
       Computer Science, Engineering, Pharmacy, Dentistry, Physiotherapy, Biotechnology,
       Nutrition & Food, Management Sciences, Languages, Mass Communication, Arts & Design,
       plus the university requirement courses.
       First match wins, so specific subjects come before general ones.
    ===================================================== */

    // The pictures are separate files (images/ in the GitHub repo) that the userscript manager downloads once, on install.
    // If one is missing, the course gets its subject pattern instead.
    const photoUrl = (k) => { try { return GM_getResourceURL('cp-' + k) || ''; } catch (e) { return ''; } };

    // course photos: name -> vertical focus %
    const PHOTOS = { phys2: 50, phys1: 50, mech1: 45, mech2: 52, chem: 55, draw: 42, eng201: 50, calc1: 60, calc2: 78, workshop: 52, it: 50, eng101: 50, history: 50, worldhist: 50, critical: 50, opinion: 50, arthist: 22, design: 40, linalg: 50, masscomm: 50, psych: 50 };

    // which photo belongs to which course (by name, and by course id where one was given)
    const PHOTO_RULES = [
      ['phys2',     (t) => /physics[\s(_-]*(ii|2)\b/i.test(t)],
      ['phys1',     (t) => /physics[\s(_-]*(i|1)\b/i.test(t)],
      ['mech2',     (t) => /mechanics[\s(_-]*(ii|2)\b/i.test(t)],
      ['mech1',     (t) => /mechanics[\s(_-]*(i|1)\b/i.test(t)],
      ['chem',      (t) => /chemistry/i.test(t)],
      ['draw',      (t) => /\bdrawing\b/i.test(t)],
      ['eng201',    (t, id) => id === '1045' || /research\s+writing|ENG[_\s-]?201/i.test(t)],
      ['eng101',    (t) => /academic\s+english|english\s+101|ENG[_\s-]?101/i.test(t)],
      ['calc2',     (t) => /calculus[\s(_-]*(ii|2)\b/i.test(t)],
      ['calc1',     (t) => /calculus[\s(_-]*(i|1)\b/i.test(t)],
      ['workshop',  (t) => /workshop/i.test(t)],
      ['history',   (t, id) => id === '2245' || /contem\w*\s+egypt/i.test(t)],
      ['worldhist', (t) => /world\s+history|HUM[_\s-]?130(?!\d)/i.test(t)],
      ['critical',  (t, id) => id === '2291' || /critical\s*(&|and)?\s*design\s*thinking|critical\s+thinking/i.test(t)],
      ['arthist',   (t) => /art\s+history|history\s+of\s+art|تاريخ\s+الفن/i.test(t)],
      ['design',    (t) => /design\s+basics|\bbasics?\s+(of\s+)?design(?!\s+thinking)/i.test(t)],
      ['linalg',    (t) => /linear\s+algebra|الجبر\s+الخطي/i.test(t)],
      ['opinion',   (t) => /public\s+opinion|الر[أا]ي\s+العام/i.test(t)],
      ['masscomm',  (t) => /mass\s+comm/i.test(t)],
      ['psych',     (t) => /psycholog|علم\s*النفس/i.test(t)],
      ['it',        (t) => /(^|[^A-Za-z])IT([^A-Za-z]|$)/.test(t) || /information\s+technology/i.test(t)],
    ];
    const photoKeyFor = (text, id) => {
      const r = PHOTO_RULES.find(([k, test]) => PHOTOS[k] && test(text || '', id == null ? '' : String(id)));
      return r ? r[0] : null;
    };
    const courseIdOf = (a) => {
      try {
        const h = a.href || (a.closest && (a.closest('a') || {}).href);
        return h ? new URL(h, location.href).searchParams.get('id') : null;
      } catch (e) { return null; }
    };
    const photoDone = {};
    function ensurePhotoStyle(k) {                       // one CSS rule per photo, shared by every card / banner; false = no picture
      if (k in photoDone) return photoDone[k];
      const url = photoUrl(k);
      photoDone[k] = !!url;
      if (!url) return false;
      let st = document.getElementById('cp-photo-style');
      if (!st) { st = document.createElement('style'); st.id = 'cp-photo-style'; document.head.appendChild(st); }
      st.appendChild(document.createTextNode(`.cp-ph-${k}{--photo:url("${url}");--py:${PHOTOS[k]}%}\n`));
      return true;
    }
    const gearD = (r, n, t) => {
      const p = [];
      for (let i = 0; i < n * 4; i++) {
        const a = (i / (n * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r + t : r;
        p.push(`${(rr * Math.cos(a)).toFixed(1)} ${(rr * Math.sin(a)).toFixed(1)}`);
      }
      return `<path d="M${p.join('L')}Z"/><circle r="${(r * .35).toFixed(1)}"/>`;
    };

    // line icons, each drawn around (0,0) inside roughly a 40 x 40 box
    const ICON = {
      atom: '<ellipse rx="19" ry="7"/><ellipse rx="19" ry="7" transform="rotate(60)"/><ellipse rx="19" ry="7" transform="rotate(120)"/><circle r="3" fill="currentColor"/>',
      flask: '<path d="M-5-18h10M-3-18v12L-16 14a4 4 0 0 0 3.5 6h25a4 4 0 0 0 3.5-6L3-6v-12M-11 6h22"/>',
      tube: '<g transform="rotate(25)"><path d="M-5-18h10M-4-18v28a4 4 0 0 0 8 0v-28M-4 2h8"/></g>',
      gear: gearD(13, 8, 5),
      bolt: '<path d="M5-20L-10 3h9L-5 20 12-6H3z"/>',
      code: '<path d="M-8-12L-20 0l12 12M8-12L20 0 8 12M3-16l-6 32"/>',
      book: '<path d="M0-12Q-10-18-20-14v28Q-10 10 0 16 10 10 20 14v-28Q10-18 0-12zM0-12V16"/>',
      cap: '<path d="M0-14L-22-5 0 4 22-5zM-12-1v10q12 8 24 0v-10M22-5v12"/>',
      dna: '<path d="M-10-18C10-8-10 8 10 18M10-18C-10-8 10 8-10 18M-6-12h12M-8 0h16M-6 12h12"/>',
      cell: '<circle r="17"/><circle cx="-4" cy="-3" r="6"/><circle cx="9" cy="8" r="2" fill="currentColor"/><circle cx="8" cy="-9" r="2" fill="currentColor"/>',
      microscope: '<path d="M-3-18l8 4-6 16-8-4zM-9 6c-6 2-8 10 4 10h12c8 0 12-6 10-14M-16 18h26"/>',
      tooth: '<path d="M-13-8c0-9 7-10 13-7 6-3 13-2 13 7 0 9-4 9-5 19-1 6-5 6-6 0-1-4-1-5-2-5s-1 1-2 5c-1 6-5 6-6 0-1-10-5-10-5-19z"/>',
      pill: '<g transform="rotate(-40)"><rect x="-18" y="-8" width="36" height="16" rx="8"/><path d="M0-8v16"/></g>',
      cross: '<path d="M-5-17h10v12h12v10H5v12H-5V5h-12V-5h12z"/>',
      pulse: '<path d="M-20 2h9l4-10 7 20 5-14 3 4h12"/>',
      heart: '<path d="M0 16C-22 2-16-14-6-13c4 0 6 3 6 5 0-2 2-5 6-5 10-1 16 11-6 24z"/>',
      runner: '<circle cx="5" cy="-15" r="4"/><path d="M3-9L-3 3l8 5-2 11M-3 3l-11 3M3-9l11 5"/>',
      chart: '<path d="M-16 16V4M-6 16V-6M4 16V-2M14 16V-14M-20 18h38"/>',
      trend: '<path d="M-20 12l10-10 8 6 16-18M6-12h10v10"/>',
      coin: '<circle r="16"/><text y="8" font-size="20" text-anchor="middle" fill="currentColor" stroke="none" font-family="Georgia,serif">$</text>',
      briefcase: '<rect x="-18" y="-8" width="36" height="24" rx="3"/><path d="M-7-8v-5h14v5M-18 2h36"/>',
      megaphone: '<path d="M-16-4h8l16-10v28L-8 4h-8zM-8 4l2 12h6"/>',
      camera: '<rect x="-18" y="-10" width="36" height="26" rx="4"/><circle cy="3" r="7"/><path d="M-8-10l3-5h10l3 5"/>',
      clapper: '<rect x="-18" y="-4" width="36" height="20"/><path d="M-18-4l36-10M-8-7l-4-6M2-10l-4-6M12-13l-4-6"/>',
      mic: '<rect x="-6" y="-18" width="12" height="22" rx="6"/><path d="M-12-2a12 12 0 0 0 24 0M0 10v8M-6 18h12"/>',
      news: '<rect x="-18" y="-14" width="36" height="28" rx="2"/><path d="M-12-6h12M-12 0h12M-12 6h12M6-6h6v12H6z"/>',
      pen: '<path d="M-14 16l2-8L10-14l6 6L-6 14zM6-10l6 6"/>',
      palette: '<path d="M0-16C-14-16-20-4-16 6c3 8 12 6 12 0 0-4 4-5 8-3 10 4 16-6 14-12-2-6-10-7-18-7z"/><circle cx="-8" cy="-4" r="2"/><circle cx="0" cy="-9" r="2"/><circle cx="8" cy="-4" r="2"/>',
      bubble: '<path d="M-18-14h36v22H-2l-10 8V8h-6z"/><path d="M-10-5h20M-10 1h12"/>',
      globe: '<circle r="17"/><ellipse rx="7" ry="17"/><path d="M-17 0h34M-14-9h28M-14 9h28"/>',
      scales: '<path d="M0-18v32M-8 16h16M-16-12h32M-16-12l-7 16h14zM16-12l-7 16h14z"/>',
      temple: '<path d="M-18-8L0-18l18 10zM-14-6v18M-5-6v18M5-6v18M14-6v18M-20 14h40"/>',
      pyramid: '<path d="M0-16L20 14H-20zM0-16L-6 14M-10 2h20"/>',
      compass: '<circle r="3"/><path d="M0-3L-12 18M0-3l12 21M-8 8h16M0-3v-12"/>',
      ruler: '<path d="M-16 16V-16L16 16z"/><path d="M-16 6h6M-16-2h4M-16-10h6"/>',
      city: '<path d="M-18 16V-2h10v18M-8 16V-16h12v32M4 16V2h12v14M-20 16h40M-4-8h4M-4 0h4M-4 8h4"/>',
      house: '<path d="M-18 0L0-16l18 16M-14-2v18h28V-2M-4 16v-9h8v9"/>',
      bridge: '<path d="M-20 6h40M-12 6V-14M12 6V-14M-12-14Q0 4 12-14M-20 6Q-12-4-12-14M20 6Q12-4 12-14M-20 14h40"/>',
      helmet: '<path d="M-16 6a16 16 0 0 1 32 0zM-20 6h40M-3-10v6"/>',
      drop: '<path d="M0-18C12-2 14 4 14 8a14 14 0 0 1-28 0c0-4 2-10 14-26z"/>',
      flame: '<path d="M0-18C4-6 14-2 12 8a12 12 0 0 1-24 0C-12 2-6-2-4-8-2-4 0-6 0-18z"/>',
      therm: '<rect x="-4" y="-18" width="8" height="26" rx="4"/><circle cy="12" r="7"/><path d="M0-8v18"/>',
      net: '<circle cx="-14" cy="-8" r="4"/><circle cx="14" cy="-8" r="4"/><circle cy="14" r="4"/><path d="M-10-8h20M-12-4l10 14M12-4L2 10"/>',
      db: '<ellipse cy="-12" rx="15" ry="5"/><path d="M-15-12v24c0 6 30 6 30 0v-24M-15 0c0 6 30 6 30 0"/>',
      shield: '<path d="M0-18l15 5v10c0 10-6 15-15 19-9-4-15-9-15-19v-10z"/><path d="M-6 0l4 5 8-10"/>',
      lock: '<rect x="-12" y="-4" width="24" height="18" rx="3"/><path d="M-7-4v-6a7 7 0 0 1 14 0v6"/>',
      chip: '<rect x="-11" y="-11" width="22" height="22" rx="2"/><path d="M-6-17v6M0-17v6M6-17v6M-6 11v6M0 11v6M6 11v6M-17-6h6M-17 0h6M-17 6h6M11-6h6M11 0h6M11 6h6"/>',
      monitor: '<rect x="-18" y="-14" width="36" height="24" rx="3"/><path d="M-6 16h12M0 10v6"/>',
      phone: '<rect x="-9" y="-17" width="18" height="34" rx="3"/><path d="M-3 12h6"/>',
      cloud: '<path d="M-12 10a8 8 0 0 1 0-16 11 11 0 0 1 21-2 8 8 0 0 1 3 18z"/>',
      robot: '<rect x="-14" y="-10" width="28" height="22" rx="4"/><circle cx="-5" cy="0" r="3"/><circle cx="5" cy="0" r="3"/><path d="M0-10v-6M-8 12v4M8 12v4"/>',
      resistor: '<path d="M-20 0h8l3-8 6 16 6-16 3 8h8"/>',
      sine: '<path d="M-20 0q5-14 10 0t10 0 10 0 10 0"/>',
      magnet: '<path d="M-14 16V-2a14 14 0 0 1 28 0v18h-9V-2a5 5 0 0 0-10 0v18z"/>',
      bulb: '<path d="M-8 8a12 12 0 1 1 16 0c-3 3-3 5-3 8h-10c0-3 0-5-3-8zM-5 20h10"/>',
      planet: '<circle r="10"/><ellipse rx="20" ry="6" transform="rotate(-20)"/>',
      leaf: '<path d="M-16 14C-16-6 0-16 16-16 16 0 6 14-16 14zM-16 14L4-6"/>',
      sun: '<circle r="8"/><path d="M0-18v5M0 13v5M-18 0h5M13 0h5M-13-13l4 4M9 9l4 4M13-13l-4 4M-9 9l-4 4"/>',
      microbe: '<rect x="-14" y="-6" width="28" height="12" rx="6"/><path d="M-14-2h-5M-14 2h-5M14-2h5M14 2h5M-4-10v4M4-10v4M-4 6v4M4 6v4"/>',
      virus: '<circle r="9"/><path d="M0-9v-8M0 9v8M-9 0h-8M9 0h8M-6-6l-5-5M6 6l5 5M6-6l5-5M-6 6l-5 5"/>',
      users: '<circle cx="-8" cy="-8" r="6"/><circle cx="10" cy="-6" r="5"/><path d="M-20 16a12 12 0 0 1 24 0M4 16a9 9 0 0 1 16-4"/>',
      target: '<circle r="16"/><circle r="9"/><circle r="2.5" fill="currentColor"/>',
      cart: '<path d="M-20-14h6l4 22h20l4-16H-12"/><circle cx="-6" cy="14" r="2"/><circle cx="10" cy="14" r="2"/>',
      truck: '<path d="M-20 8V-8h22v16M2-4h10l8 8v4H2"/><circle cx="-10" cy="10" r="3"/><circle cx="10" cy="10" r="3"/>',
      calc: '<rect x="-12" y="-17" width="24" height="34" rx="3"/><path d="M-7-10h14M-7-2h3M0-2h3M7-2h0M-7 6h3M0 6h3M-7 12h3M0 12h3"/>',
      doc: '<path d="M-12-17h16l8 8v26h-24zM4-17v8h8M-6-2h12M-6 4h12M-6 10h8"/>',
      dumbbell: '<path d="M-18-6v12M-12-9v18M12-9v18M18-6v12M-12 0h24"/>',
      spine: '<rect x="-7" y="-18" width="14" height="7" rx="3"/><rect x="-8" y="-8" width="16" height="7" rx="3"/><rect x="-7" y="2" width="14" height="7" rx="3"/><rect x="-5" y="12" width="10" height="6" rx="3"/>',
      mask: '<path d="M-16-12h32v12c0 10-8 16-16 16S-16 10-16 0zM-9-4h5M4-4h5M-6 6q6 5 12 0"/>',
      note: '<path d="M-6 14V-12l16-4v26M-6 14a5 4 0 1 1-.1 0M10 10a5 4 0 1 1-.1 0"/>',
      flag: '<path d="M-14 18V-16M-14-14h26l-6 8 6 8h-26"/>',
      hourglass: '<path d="M-10-16h20M-10 16h20M-8-16c0 12 8 12 8 16s-8 4-8 16M8-16c0 12-8 12-8 16s8 4 8 16"/>',
      pin: '<path d="M0 18C-10 6-14 0-14-6a14 14 0 0 1 28 0c0 6-4 12-14 24z"/><circle cy="-6" r="5"/>',
      mountain: '<path d="M-20 16L-6-10l8 12 6-8L20 16z"/>',
      eye: '<path d="M-20 0Q0-18 20 0Q0 18-20 0z"/><circle r="5"/>',
      firstaid: '<rect x="-16" y="-8" width="32" height="24" rx="3"/><path d="M-6-8v-5h12v5M0 0v10M-5 5h10"/>',
      apple: '<path d="M0-8C-10-14-18-6-16 4c2 10 8 16 16 12 8 4 14-2 16-12 2-10-6-18-16-12zM0-8c0-5 2-8 6-10"/>',
      fork: '<path d="M-8-18v12a4 4 0 0 0 8 0v-12M-4-18v34M10-18c-6 4-6 14 0 16v18"/>',
      lamp: '<path d="M-10-16h20l6 20h-32zM0 4v12M-8 18h16"/>',
      chair: '<path d="M-8-16v18h16v-18M-12 2h24M-10 2v14M10 2v14"/>',
      hanger: '<path d="M0-14a4 4 0 1 1 4 4c-2 1-4 2-4 4v3L-18 14h36L0 4"/>',
      scissors: '<circle cx="-8" cy="12" r="4"/><circle cx="8" cy="12" r="4"/><path d="M-5 9L10-16M5 9L-10-16"/>',
      search: '<circle cx="-4" cy="-4" r="11"/><path d="M5 5l12 12"/>',
      curve: '<path d="M-20 14C-10 14-8-14 0-14S10 14 20 14M-22 16h44"/>',
      dice: '<rect x="-14" y="-14" width="28" height="28" rx="5"/><circle cx="-6" cy="-6" r="2" fill="currentColor"/><circle cx="6" cy="6" r="2" fill="currentColor"/><circle r="2" fill="currentColor"/>',
      cube: '<path d="M0-18L16-9v18L0 18-16 9V-9zM0 0v18M0 0L16-9M0 0L-16-9"/>',
      layers: '<path d="M0-16L20-6 0 4-20-6zM-20 2l20 10 20-10M-20 9l20 10 20-10"/>',
      antenna: '<path d="M0-4v22M-6 18h12M-8-12a11 11 0 0 0 0 16M8-12a11 11 0 0 1 0 16M-14-18a20 20 0 0 0 0 28M14-18a20 20 0 0 1 0 28"/><circle cy="-4" r="2.5" fill="currentColor"/>',
      pylon: '<path d="M0-18L-10 18M0-18L10 18M-6-4h12M-8 6h16M-14-10h28"/>',
      turbine: '<path d="M0 0v18M0 0L-3-16M0 0l14 8M0 0L-14 8"/><circle r="2.5" fill="currentColor"/>',
      theodolite: '<path d="M0-6L-12 18M0-6l12 24M0-6v24"/><rect x="-6" y="-16" width="12" height="10" rx="2"/>',
      gauge: '<path d="M-18 8a18 18 0 0 1 36 0M0 8L8-8M-18 8h4M18 8h-4M0-10v4"/>',
      head: '<path d="M-10 16V8c-8-4-10-14-4-22 6-6 18-4 22 4 3 6 1 10-2 13l1 5-6 2v6z"/>',
      tree: '<circle cy="-13" r="4"/><circle cx="-12" cy="4" r="4"/><circle cx="12" cy="4" r="4"/><path d="M-2-9L-10 0M2-9l8 9M-14 8l-4 8M-10 8l4 8"/>',
      gamepad: '<rect x="-20" y="-9" width="40" height="22" rx="10"/><path d="M-11-2v8M-15 2h8"/><circle cx="8" cy="0" r="1.5" fill="currentColor"/><circle cx="13" cy="4" r="1.5" fill="currentColor"/>',
    };

    // [pattern, emoji, background 1, background 2, accent colour, icons]
    const SUBJECTS = [
      // ---------- university requirements ----------
      [/arabic|عرب|نحو|بلاغة/i, '📖', '#0c4a43', '#062b2c', '#ffd166', 'IMG'],
      [/egypt\w*\s+(civil|histor|heritage)|pharaoh|حضارة مصر/i, '🏺', '#854d0e', '#3d2005', '#fde68a', ['pyramid', 'sun', 'temple', 'hourglass']],
      [/human rights|(?<!media\s)ethic|moral|citizenship|حقوق الإنسان|أخلاق/i, '🕊️', '#1e3a8a', '#0f1f4d', '#fde68a', ['scales', 'users', 'flag', 'bulb']],
      [/critical thinking|philosoph|reasoning|فلسف|منطق|تفكير/i, '💡', '#374151', '#111827', '#fcd34d', ['bulb', '~?', 'book', 'head']],
      [/communication skills|presentation|public speaking|soft skills|interpersonal|study skills|career|employab|مهارات/i, '🎤', '#0369a1', '#082f49', '#bae6fd', ['mic', 'bubble', 'users', 'bulb']],
      [/first aid|physical education|fitness|wellness|safety|اللياقة/i, '⛑️', '#b91c1c', '#450a0a', '#fecaca', ['firstaid', 'runner', 'heart', 'shield']],
      [/research|methodolog|thesis|dissertation|capstone|graduation project|بحث/i, '🔎', '#334155', '#0f172a', '#93c5fd', ['search', 'doc', 'chart', 'book']],

      // ---------- Computer Science ----------
      [/machine learning|artificial intel|deep learning|neural|\bai\b|ذكاء/i, '🤖', '#2e1065', '#12052e', '#c084fc', ['robot', 'head', 'net', 'bulb']],
      [/bioinformatic|computational bio/i, '🧬', '#134e4a', '#042f2e', '#5eead4', ['dna', 'code', 'db', 'chart']],
      [/cyber|security|crypt|forensic|hacking|أمن/i, '🛡️', '#1f1d3a', '#0b0a1d', '#f87171', ['shield', 'lock', 'code', 'chip']],
      [/management information|\bmis\b|\berp\b|information systems?|enterprise (system|resource)/i, '🖥️', '#155e75', '#083344', '#a5f3fc', ['monitor', 'db', 'briefcase', 'chart']],
      [/database|\bsql\b|data ?warehouse|big data|information retrieval|قواعد/i, '🗄️', '#0f3d3e', '#041f20', '#5eead4', ['db', 'cloud', 'code', 'chart']],
      [/data (science|mining|analy|visuali)|analytics/i, '📈', '#0f4c75', '#07263d', '#67e8f9', ['chart', 'db', '~∑', 'search']],
      [/network|internet of|\biot\b|cloud|distributed|wireless sens/i, '🌐', '#0a2540', '#050f1c', '#22d3ee', ['net', 'cloud', 'antenna', 'globe']],
      [/\bweb\b|html|front.?end|back.?end|internet computing|javascript/i, '🕸️', '#1e3a8a', '#0b1a4a', '#93c5fd', ['globe', 'code', 'monitor', 'net']],
      [/mobile|android|\bios\b|app development/i, '📱', '#0f766e', '#042f2e', '#99f6e4', ['phone', 'code', 'cloud', 'bulb']],
      [/game|computer graphics|animation|3d|virtual real|augmented|human.computer|\bhci\b|\bux\b|user (interface|experience)/i, '🎮', '#4c1d95', '#1e0a4a', '#f0abfc', ['gamepad', 'cube', 'palette', 'monitor']],
      [/operating system|computer (architecture|organi)|logic design|digital (logic|system)|microprocessor|microcontroller|embedded|assembly|\bvlsi\b/i, '🔌', '#14532d', '#052e16', '#bef264', ['chip', 'code', 'gear', 'bolt']],
      [/software|agile|requirement|\buml\b|devops|systems? (analysis|design)|object.oriented|design pattern/i, '🧩', '#164e63', '#083344', '#67e8f9', ['code', 'gear', 'doc', 'tree']],
      [/algorithm|data struct|discrete|automata|theory of computation|compiler/i, '🧮', '#1e293b', '#0b1220', '#38bdf8', ['tree', 'code', '~∑', 'net']],

      // ---------- Mass Communication ----------
      [/journal|news|reporting|editing|\bpress\b|صحاف/i, '📰', '#1f2937', '#0b0f19', '#fca5a5', ['news', 'pen', 'mic', 'bubble']],
      [/broadcast|radio\b|television|\btv\b|podcast|webcast|audio|إذاعة|تلفزيون/i, '📻', '#7f1d1d', '#3b0a0a', '#fecaca', ['mic', 'antenna', 'camera', 'clapper']],
      [/public relation|\bpr\b|advertis|campaign|corporate communication|marketing communication|copywrit|إعلان|علاقات عامة/i, '📣', '#86198f', '#3b0764', '#f5d0fe', ['megaphone', 'target', 'bubble', 'bulb']],
      [/photograph|camera|cinematograph|تصوير/i, '📷', '#27272a', '#09090b', '#e4e4e7', ['camera', 'bulb', 'eye', 'sun']],
      [/\bfilms?\b|cinema|theat|stage|screenwrit|scriptwrit|video production|فيلم|سينما|مسرح/i, '🎬', '#450a0a', '#1c0404', '#fcd34d', ['clapper', 'mask', 'camera', '~★']],
      [/social media|digital (media|journalism|storytelling|content)|multimedia|new media|content (creation|strateg)|mass comm|\bmedia\b|إعلام|اعلام/i, '📱', '#1d4ed8', '#0b1f66', '#bfdbfe', ['phone', 'bubble', 'globe', 'camera']],

      // ---------- Arts & Design (specific) ----------
      [/fashion|textile|garment|costume|pattern making|apparel|fabric|أزياء/i, '👗', '#9d174d', '#500724', '#fbcfe8', ['hanger', 'scissors', 'palette', 'pen']],
      [/interior|furniture|space planning|decor|ديكور/i, '🛋️', '#78350f', '#2d1405', '#fed7aa', ['chair', 'lamp', 'house', 'ruler']],

      // ---------- Dentistry, Physiotherapy, Pharmacy, Biotechnology ----------
      [/dental|dentist|\boral\b|endodont|periodont|orthodont|prosthodont|tooth|teeth|caries|أسنان/i, '🦷', '#0e7490', '#083344', '#e0f2fe', ['tooth', 'cross', 'shield', 'bulb']],
      [/physical therapy|physiotherap|kinesio|biomechanic|rehabilit|exercise|orthop|sports|musculo|electrotherap|manual therapy|علاج طبيعي/i, '🏃', '#c2410c', '#431407', '#fed7aa', ['runner', 'dumbbell', 'spine', 'pulse']],
      [/pharmacolog|toxicolog|drug|therapeutic|pharmacotherap/i, '💊', '#4c1d95', '#1e0a4a', '#d8b4fe', ['pill', 'pulse', 'cell', 'flask']],
      [/pharmaceut|dosage|formulation|biopharm|pharmacokinetic|cosmetic/i, '⚗️', '#0f766e', '#042f2e', '#99f6e4', ['pill', 'tube', 'flask', 'drop']],
      [/medicinal|pharmacognos|phytochem|natural product|herbal|botan|plant (biology|science|physiolog)/i, '🌿', '#166534', '#052e16', '#bbf7d0', ['leaf', 'flask', 'pill', 'sun']],
      [/clinical|pharmacy|pharmacist|hospital|patient|صيدل/i, '⚕️', '#115e59', '#042f2e', '#99f6e4', ['cross', 'pill', 'heart', 'pulse']],
      [/biotech|bioprocess|fermentation|tissue|genetic engineering|bioreactor/i, '🧫', '#0e7490', '#083344', '#a5f3fc', ['dna', 'tube', 'cell', 'bulb']],

      // ---------- Engineering ----------
      [/engineering draw|technical draw|descriptive geom|\bcad\b|autocad|revit|رسم/i, '📐', '#1e3a5f', '#0b1b30', '#93c5fd', ['ruler', 'compass', 'cube', 'pen']],
      [/biomedical|medical (device|instrument|electronic|imaging)/i, '🩻', '#0f766e', '#042f2e', '#a7f3d0', ['pulse', 'chip', 'heart', 'gear']],
      [/telecom|signals?\b|antenna|microwave|radar|communications?\b|information theory|\bdsp\b|اتصالات/i, '📡', '#1e3a8a', '#0f1f4d', '#93c5fd', ['antenna', 'sine', 'chip', 'globe']],
      [/electronic|analog|semiconductor|amplifier|\bpcb\b|إلكترون|الكترون/i, '🔌', '#064e3b', '#022c22', '#fcd34d', ['chip', 'resistor', 'bolt', 'sine']],
      [/physic\w*\s*(ii\b|2\b)|electromagnet|electricity|electric (circuit|field)|circuit|magnet|كهرب|دوائر/i, '⚡', '#2b1b6b', '#14093a', '#fde047', ['bolt', 'magnet', 'resistor', 'sine']],
      [/electrical machine|power (system|electronic|plant|engineer)|high voltage|transformer|renewable|solar|wind energy|energy|قوى/i, '🔋', '#713f12', '#2e1a07', '#fde047', ['pylon', 'turbine', 'sun', 'bolt']],
      [/mechatron|robot|actuator|drone/i, '🦾', '#334155', '#0f172a', '#5eead4', ['robot', 'gear', 'chip', 'bolt']],
      [/control|automat|servo|\bplc\b|instrumentation|sensors?/i, '🎛️', '#334155', '#0f172a', '#5eead4', ['gauge', 'gear', 'sine', 'chip']],
      [/industrial|operations research|production|manufactur|workshop|lean\b|six sigma|ergonomic|facility|supply chain|logistic|inventory|quality|ورشة|إنتاج/i, '🏭', '#44403c', '#1c1917', '#fcd34d', ['gear', 'truck', 'gauge', 'calc']],
      [/thermo|\bheat|combustion|refrigerat|air.?condition|hvac|حرار/i, '🔥', '#7c1d12', '#3a0b06', '#fdba74', ['flame', 'therm', 'gear', 'drop']],
      [/fluid|hydraul|pneumat|hydrolog|water|pump|turbomachin|موائع|مياه/i, '💧', '#0c4a6e', '#06263a', '#7dd3fc', ['drop', 'gauge', 'sine', 'gear']],
      [/geotech|soil|foundation|survey|geodes|highway|transport|traffic|road/i, '🧭', '#57534e', '#1c1917', '#fdba74', ['theodolite', 'layers', 'mountain', 'pin']],
      [/mechanic|dynamic|statics|kinematic|machine (design|element)|vibration|strength of material|stress|ميكانيك/i, '⚙️', '#3a3f47', '#1c1f24', '#fb923c', ['gear', 'gauge', 'flame', 'ruler']],
      [/material|metal|crystal|polymer|ceramic|corrosion|مواد|معادن/i, '🧱', '#3f3f46', '#18181b', '#a5b4fc', ['cube', 'layers', 'atom', 'gear']],
      [/architect|urban|planning|landscape|housing|عمارة|معمار|عمران/i, '🏛️', '#374151', '#111827', '#e7e5e4', ['house', 'city', 'ruler', 'compass']],
      [/structur|concrete|steel|civil|bridge|construction|مدني|إنشاء|خرسانة/i, '🏗️', '#5b3a1a', '#2c1a0a', '#fbbf24', ['bridge', 'city', 'helmet', 'ruler']],
      [/environment|sustainab|climate|ecolog|waste|pollution|بيئة/i, '🌱', '#166534', '#052e16', '#bbf7d0', ['leaf', 'globe', 'drop', 'sun']],

      // ---------- basic medical / life sciences ----------
      [/biochem|molecular|genetic|\bdna\b|genom|cell biology|proteom|enzym|\bgene\b/i, '🧬', '#0e7490', '#083344', '#a5f3fc', ['dna', 'cell', 'tube', 'flask']],
      [/microb|bacteri|virolog|parasit|mycolog|infect|antibiotic|فيروس|ميكروب/i, '🦠', '#365314', '#1a2e05', '#d9f99d', ['microbe', 'virus', 'microscope', 'tube']],
      [/immun|serolog/i, '🛡️', '#9f1239', '#4c0519', '#fda4af', ['shield', 'cell', 'virus', 'cross']],
      [/anatom|physiolog|histolog|embryolog|patholog|cytolog|hematolog|radiolog/i, '🫀', '#7f1d1d', '#3b0a0a', '#fecaca', ['heart', 'spine', 'head', 'microscope']],
      [/\bbio|zoolog|life science|أحياء|احياء|بيولوج/i, '🔬', '#166534', '#052e16', '#bbf7d0', ['cell', 'leaf', 'dna', 'microscope']],
      [/nutrition|food|diet|culinary|gastronom|bakery|غذاء|تغذية/i, '🥗', '#3f6212', '#1a2e05', '#fde68a', ['apple', 'leaf', 'fork', 'flask']],
      [/medic|surgery|health|nursing|emergency|epidemiolog|(^|\s)طب(\s|$)|صحة/i, '🩺', '#b91c1c', '#450a0a', '#fee2e2', ['cross', 'pulse', 'firstaid', 'heart']],

      // ---------- basic sciences ----------
      [/astro|space|aero|satellite|فلك|فضاء/i, '🚀', '#1e1b4b', '#0a0820', '#c7d2fe', ['planet', 'sun', 'atom', 'bulb']],
      [/physic|quantum|nuclear|optic|wave|فيزياء/i, '⚛️', '#1e2a78', '#0e1544', '#7dd3fc', ['atom', 'sine', 'planet', 'magnet']],
      [/chem|organic|كيمياء/i, '🧪', '#14532d', '#052e16', '#bef264', ['flask', 'atom', 'tube', 'drop']],
      [/statistic|probab|biostat|إحصاء|احصاء|احتمال/i, '📊', '#0f4c75', '#07263d', '#67e8f9', ['curve', 'chart', '~σ', 'dice']],
      [/math|calculus|algebra|geometr|differential|numerical|trigon|optimi[sz]|رياضيات|تفاضل|تكامل|جبر/i, '🧮', '#3b1d6e', '#1b0c3a', '#f0abfc', ['~∑', '~π', '~∫', '~∞']],

      // ---------- general computing ----------
      [/program|coding|computer (science|skills|application)|computing|informat|\bit\b|\bict\b|برمج|حاسب|حاسوب/i, '💻', '#0b2a3f', '#04121e', '#38f5a1', ['code', 'monitor', '~{ }', 'chip']],

      // ---------- Languages ----------
      [/translat|interpret|subtitl|ترجمة/i, '🌍', '#0f766e', '#042f2e', '#99f6e4', ['bubble', '~Aa', 'globe', 'book']],
      [/linguist|phonetic|phonolog|syntax|semantic|morpholog|pragmatic|discourse|لغويات/i, '🗣️', '#7c2d12', '#2d1405', '#fed7aa', ['bubble', 'mic', '~Aa', 'book']],
      [/french|français|francais/i, '🗼', '#1e3a8a', '#0b1a4a', '#fca5a5', ['bubble', '~é', 'book', 'pen']],
      [/german|deutsch/i, '🏰', '#292524', '#0c0a09', '#fcd34d', ['bubble', '~ß', 'book', 'pen']],
      [/spanish|español|espanol/i, '💃', '#b91c1c', '#450a0a', '#fde047', ['bubble', '~ñ', 'book', 'pen']],
      [/italian/i, '🍕', '#166534', '#052e16', '#fca5a5', ['bubble', '~à', 'book', 'pen']],
      [/chinese|mandarin/i, '🏮', '#991b1b', '#450a0a', '#fde047', ['bubble', '~你', 'book', 'pen']],
      [/japanese/i, '🗾', '#9f1239', '#4c0519', '#fecdd3', ['bubble', '~あ', 'book', 'pen']],
      [/russian/i, '🪆', '#1e3a8a', '#0f1f4d', '#e2e8f0', ['bubble', '~Ж', 'book', 'pen']],
      [/turkish/i, '🕌', '#b91c1c', '#450a0a', '#fef3c7', ['bubble', '~ğ', 'book', 'pen']],
      [/english|writing|composition|grammar|reading|speaking|essay|ielts|academic|tefl|teaching|pedagog|انجليز|إنجليز/i, '✍️', '#78350f', '#2d1405', '#fde68a', ['book', 'pen', 'bubble', '~Aa']],
      [/literatur|poetry|drama|novel|shakespear|folklore|comparative|أدب/i, '📚', '#581c87', '#2e1065', '#e9d5ff', ['book', 'mask', 'pen', '~“']],
      [/language|لغة/i, '🗣️', '#0369a1', '#082f49', '#bae6fd', ['bubble', '~Aa', 'globe', 'book']],

      // ---------- Law, Management Sciences ----------
      [/\blaws?\b|legal|legislat|constitution|jurisprud|contract|قانون|حقوق/i, '⚖️', '#422006', '#1c0d03', '#fcd34d', ['scales', 'doc', 'temple', 'flag']],
      [/account|audit|bookkeep|\btax|costing|محاسب/i, '🧾', '#14532d', '#052e16', '#86efac', ['calc', 'coin', 'doc', 'chart']],
      [/financ|invest|banking|\bbank|insurance|portfolio|capital|stock|monetary|fintech|مال/i, '💰', '#064e3b', '#022c22', '#6ee7b7', ['coin', 'trend', 'chart', 'briefcase']],
      [/econom|trade|اقتصاد/i, '📊', '#1e40af', '#0b1f66', '#fcd34d', ['trend', 'coin', 'globe', 'chart']],
      [/marketing|consumer|sales|retail|brand|e-?commerce|تسويق/i, '🛍️', '#9d174d', '#500724', '#fbcfe8', ['megaphone', 'cart', 'target', 'chart']],
      [/human resource|\bhr\b|organi[sz]ational|leadership|negotiation|personnel|recruit|موارد بشرية/i, '🧑‍🤝‍🧑', '#6b21a8', '#2e0a4f', '#e9d5ff', ['users', 'target', 'bulb', 'briefcase']],
      [/manage|business|entrepreneur|strateg|project|operations|administration|enterprise|startup|innovation|إدارة|ادارة/i, '💼', '#1e3a5f', '#0b1b30', '#fcd34d', ['briefcase', 'target', 'users', 'chart']],

      // ---------- Humanities ----------
      [/politic|government|diplomac|international relations|public policy|سياس/i, '🏛️', '#1e3a8a', '#0f1f4d', '#bfdbfe', ['flag', 'globe', 'users', 'scales']],
      [/sociolog|anthropolog|\bsocial|society|community|population|gender|اجتماع/i, '👥', '#365314', '#1a2e05', '#d9f99d', ['users', 'globe', 'bubble', 'heart']],
      [/psycholog|neuro|cogniti|behavio|counsel|mental|نفس/i, '🧠', '#581c87', '#2e1065', '#e9d5ff', ['head', 'bulb', 'eye', 'heart']],
      [/histor|archaeolog|ancient|civiliz|heritage|تاريخ|حضارة/i, '🏛️', '#78350f', '#2d1405', '#fde68a', ['temple', 'hourglass', 'pyramid', 'book']],
      [/geograph|geolog|geospatial|\bgis\b|earth|جغراف|جيولوج/i, '🌍', '#0f766e', '#042f2e', '#99f6e4', ['globe', 'pin', 'mountain', 'compass']],
      [/music|singing|choir|موسيق/i, '🎵', '#581c87', '#2e1065', '#e9d5ff', ['note', 'sine', 'mic', '~♪']],

      // ---------- Arts & Design (general) ----------
      [/graphic|typograph|illustrat|visual|layout|logo|colou?r|design|\barts?\b|paint|sculpt|aesthetic|(^|\s)فن(ون)?(\s|$)/i, '🎨', '#6d28d9', '#2e1065', '#ddd6fe', ['palette', 'pen', 'ruler', 'bulb']],
    ];
    const DEFAULT_SUBJECT = [null, '📘', '#1e3a8a', '#0f1f4d', '#93c5fd', ['book', 'cap', 'bulb', 'target']];

    const subjectFor = (text) => SUBJECTS.find(([re]) => re.test(text)) || DEFAULT_SUBJECT;

    // 160 x 160 seamless tile: four subject icons + tiny sparkles, nothing touches the tile edge
    function tileSvg(s) {
      const slots = [[40, 40, -10], [120, 40, 9], [40, 120, 8], [120, 120, -9]];
      const names = s[5];
      const glyph = (n) => (n[0] === '~'
        ? `<text y="9" font-size="27" text-anchor="middle" font-family="Georgia,'Segoe UI',serif" fill="currentColor" stroke="none">${n.slice(1)}</text>`
        : (ICON[n] || ICON.bulb));
      const g = slots.map(([x, y, r], i) => `<g transform="translate(${x} ${y}) rotate(${r})">${glyph(names[i % names.length])}</g>`).join('');
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">' +
        `<g color="${s[4]}" stroke="currentColor" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">` +
        `<g opacity=".92">${g}</g>` +
        '<g fill="currentColor" stroke="none" opacity=".5"><circle cx="80" cy="80" r="2.6"/><circle cx="80" cy="30" r="1.6"/><circle cx="80" cy="130" r="1.6"/><circle cx="30" cy="80" r="1.6"/><circle cx="130" cy="80" r="1.6"/></g>' +
        '</g></svg>';
    }

    const patCache = {};
    // paints a course card header / course banner with its subject theme (colours, accent, pattern)
    function themeNode(node, text, id) {
      const s = subjectFor(text);
      const isImg = s[5] === 'IMG';
      const arabic = isImg ? photoUrl('arabic') : '';
      const tile = isImg ? [s[0], s[1], s[2], s[3], s[4], ['book', 'pen', 'bubble', '~ع']] : s;
      const key = s[2] + s[4] + (isImg ? 'IMG' : s[5]);
      const url = arabic
        ? `url("${arabic}")`
        : (patCache[key] || (patCache[key] = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(tileSvg(tile))}")`));
      node.classList.add('cp-pat');
      node.style.setProperty('--pat', url);
      node.style.setProperty('--p1', s[2]);
      node.style.setProperty('--p2', s[3]);
      const pk = photoKeyFor(text, id);
      if (pk && ensurePhotoStyle(pk)) node.classList.add('cp-photo', 'cp-ph-' + pk);
    }

    /* =====================================================
       HELPERS
    ===================================================== */
    // Real visible course name (ignores hidden screen-reader text and title attribute)
    function getName(link) {
      const ml = link.querySelector('.multiline');
      if (ml && ml.textContent.trim()) return ml.textContent.replace(/\s+/g, ' ').trim();
      const clone = link.cloneNode(true);
      clone.querySelectorAll('.sr-only, .visually-hidden, .accesshide, .sr-only-focusable, .visually-hidden-focusable')
        .forEach((n) => n.remove());
      return clone.textContent.replace(/\s+/g, ' ').replace(/^Course name\s*/i, '').trim();
    }

    // Subject name only: strips course codes like GSE022/BSC162 and de-duplicates "Chemistry - Chemistry"
    const CODE_RE = /[A-Z]{2,4}\s?\d{2,4}[A-Za-z]?(?:\s*\/\s*[A-Z]{2,4}\s?\d{2,4}[A-Za-z]?)*/g;
    // Course code(s) found anywhere in the title, e.g. "GSE022/BSC162"
    function codeOf(raw) {
      const m = raw.match(CODE_RE) || [];
      return [...new Set(m.map((x) => x.replace(/\s+/g, '')))].join(', ');
    }
    function cleanName(raw) {
      const parts = raw.replace(CODE_RE, ' ').replace(/\(\s*\)/g, ' ')
        .split(/\s[-–:]\s|^\s*[-–:]\s|\s[-–:]\s*$/)
        .map((x) => x.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      const uniq = [];
      parts.forEach((x) => { if (!uniq.some((u) => u.toLowerCase() === x.toLowerCase())) uniq.push(x); });
      if (!uniq.length) return raw.trim();
      return tidyName(uniq.sort((a, b) => b.length - a.length)[0]);
    }
    // "Research Writing ( , ENG_201/246/ ) Research Writing ( , ..." -> "Research Writing"
    function tidyName(s) {
      const n = s.replace(/\(([^()]*)(\)|$)/g, (all, x) => (/^[\s,/._…-]*$/.test(x) || (!/[a-z\u0600-\u06ff]{2}/.test(x) && /[/,_]|[A-Z]\s?\d{2}/.test(x)) ? ' ' : all))
        .replace(/\s+/g, ' ').replace(/^[\s,;/–-]+|[\s,;/–-]+$/g, '');
      const w = n.split(' '), low = n.toLowerCase().replace(/\s*(\.\.\.|…)$/, '').split(' ');
      const cut = low.join(' ') !== n.toLowerCase() || /(\.\.\.|…)\s*$/.test(s);      // Moodle shortened it
      for (let i = Math.ceil(low.length / 2); i < low.length; i++) {                  // the same name written twice
        const a = low.slice(0, i).join(' '), b = low.slice(i).join(' ');
        if (a === b || (cut && low.length - i > 1 && a.startsWith(b))) return w.slice(0, i).join(' ');
      }
      return n || s;
    }

    // Areas that must never be turned into cards (sidebar, nav, course sections...)
    const EXCLUDE =
      '[data-region="drawer"], [data-region="drawer-container"], .drawer, #theme_boost-drawers-courseindex, ' +
      '.courseindex, nav, .navbar, .breadcrumb, .secondary-navigation, .course-content, ' +
      '.activity, .section, [data-for="section"], [data-region="blocks-column"], #block-region-side-pre';

    const isCourseLink = (a) => {
      const href = a.getAttribute('href') || '';
      return /course\/view\.php/.test(href) && !/[?&]section=/.test(href) && !/#section/.test(href) && !a.closest(EXCLUDE);
    };

    const getLink = (el) => {
      const cn = el.querySelector('.coursename');
      // on catalogue pages .coursename is a heading around the link: use the link, so it survives the rename
      if (cn && !cn.closest(EXCLUDE)) return cn.matches('a') ? cn : cn.querySelector('a') || cn;
      return [...el.querySelectorAll('a[href*="course/view.php"]')].find(isCourseLink) || null;
    };

    function findCards() {
      const set = new Set();
      document.querySelectorAll('a[href*="course/view.php"]').forEach((a) => {
        if (!isCourseLink(a)) return;
        let el = a;
        while (el.parentElement && el.parentElement !== document.body) {
          const p = el.parentElement;
          if (p.matches(EXCLUDE)) break;
          const n = [...p.children].filter((c) => [...c.querySelectorAll('a[href*="course/view.php"]')].some(isCourseLink)).length;
          if (n >= 2) { set.add(el); break; }
          el = p;
        }
      });
      if (!set.size) {
        document.querySelectorAll('[data-region="course-content"], .dashboard-card, .course-card')
          .forEach((c) => { if (!c.closest(EXCLUDE)) set.add(c); });
      }
      return [...set].filter((c) => getLink(c));
    }

    /* =====================================================
       DASHBOARD: ENHANCE CARDS
    ===================================================== */
    function enhance() {
      const cards = findCards().filter((c) => !c.dataset.cp);
      if (!cards.length) return;
      LOG('cards found:', cards.length);

      cards.forEach((card) => {
        card.dataset.cp = '1';
        card.classList.add('cp-card');
        card.parentElement.classList.add('cp-grid');

        const link = getLink(card);
        const raw = getName(link);
        const cat = (card.querySelector('.categoryname')?.textContent || '').trim();
        const name = cleanName(raw);
        const codeTxt = codeOf(raw);

        const head = document.createElement('div');
        head.className = 'cp-head';
        themeNode(head, name + ' ' + raw, courseIdOf(link));
        head.onclick = () => link.click();
        card.prepend(head);

        const meta = document.createElement('div');
        meta.className = 'cp-meta';
        meta.textContent = codeTxt || cat.replace(/\s*\(.*?\)\s*/g, '');
        if (meta.textContent) (link.closest('h1, h2, h3, h4, h5, h6') || link).after(meta);
        card.dataset.cpCat = cat || 'Other';
        link.title = raw;
        const label = link.querySelector('.multiline') || link;
        label.textContent = name;
        label.classList.add('cp-name');
        const menu = card.querySelector('.coursemenubtn, [data-bs-toggle="dropdown"], [data-toggle="dropdown"]')?.closest('.dropdown');
        if (menu && menu !== card && !menu.contains(link)) { menu.classList.add('cp-menu'); card.classList.add('cp-has-menu'); }
      });
      buildChips();
    }

    function buildChips() {
      const cards = [...document.querySelectorAll('.cp-card[data-cp-cat]')];
      if (!cards.length) return;
      const cats = [...new Set(cards.map((c) => c.dataset.cpCat))].sort();
      let bar = document.getElementById('cp-chips');
      const sig = cats.join('|') + cards.length;
      if (bar && bar.dataset.sig === sig) return;
      const active = bar?.querySelector('.active')?.dataset.cat || 'All';
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'cp-chips';
        cards[0].parentElement.parentElement.insertBefore(bar, cards[0].parentElement);
      }
      bar.dataset.sig = sig;
      bar.innerHTML = '';
      ['All', ...cats].forEach((cat) => {
        const b = document.createElement('button');
        b.className = 'cp-chip' + (cat === active ? ' active' : '');
        b.dataset.cat = cat;
        b.type = 'button';
        b.setAttribute('aria-pressed', String(cat === active));
        const n = cat === 'All' ? cards.length : cards.filter((c) => c.dataset.cpCat === cat).length;
        b.textContent = `${cat} (${n})`;
        b.onclick = () => {
          bar.querySelectorAll('.cp-chip').forEach((x) => { if (x.id === 'cp-scan-btn') return; x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
          cards.forEach((c) => { if (cat === 'All' || c.dataset.cpCat === cat) c.style.removeProperty('display'); else c.style.setProperty('display', 'none', 'important'); });
        };
        bar.appendChild(b);
      });
      const scan = document.createElement('button');
      scan.className = 'cp-chip';
      scan.id = 'cp-scan-btn';
      scan.type = 'button';
      scan.textContent = 'Find work I haven’t submitted';
      scan.onclick = (e) => openByHand(e, openScan);
      bar.appendChild(scan);
    }

    /* =====================================================
       COURSE PAGE: banner, weeks, due dates, zoom
    ===================================================== */
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };

    // "Tuesday, 27 October 2026, 11:00 AM" -> Date
    function parseMoodleDate(s) {
      const t = s.replace(/^[A-Za-z]+,\s*/, '').replace(/,/g, '').trim();
      const d = new Date(t);
      return isNaN(d) ? null : d;
    }
    function rel(ms) {
      const h = ms / 36e5;
      if (h < 1) return Math.max(1, Math.round(ms / 6e4)) + ' min';
      const hrs = Math.round(h), d = Math.floor(hrs / 24);
      if (!d) return hrs + 'h';
      return d + 'd' + (d < 3 && hrs % 24 ? ` ${hrs % 24}h` : '');      // never round up to a whole extra day
    }
    function chipFor(ts) {
      const ms = ts - Date.now();
      if (ms < 0) return { cls: 'past', txt: 'Closed ' + rel(-ms) + ' ago' };
      return { cls: ms < 864e5 ? 'hot' : ms < 7 * 864e5 ? 'near' : 'later', txt: rel(ms) + ' left' };
    }
    // the whole block Moodle uses for its photo header (photo wrapper + card + breadcrumb + title);
    // climbs to the outermost wrapper that holds neither the course content nor the tabs
    function headerBlock() {
      const cc = document.querySelector('.course-content');
      if (!cc) return null;
      const hdr = document.querySelector('#page-header');
      const h1 = [...document.querySelectorAll('h1')].find((h) => !h.closest('#cp-hero'));
      let e = hdr && !hdr.contains(cc) ? hdr : h1;
      if (!e) return null;
      while (e.parentElement && e.parentElement !== document.body &&
             !e.parentElement.contains(cc) && !e.parentElement.querySelector('.secondary-navigation')) {
        e = e.parentElement;
      }
      return e;
    }

    // belt and braces: no photo background / image may survive anywhere around the banner
    function stripPhotos() {
      const hero = document.getElementById('cp-hero');
      if (!hero) return;
      for (let a = hero.parentElement; a && a !== document.body; a = a.parentElement) {
        if (!a.classList.contains('cp-nophoto')) a.classList.add('cp-nophoto');
      }
    }

    function buildHero(sections, total, upcoming, assigns, known, done) {
      const main = document.querySelector('#region-main');
      if (!main) return;
      const sig = [sections, total, upcoming, assigns, known, done].join('|');
      let hero = document.getElementById('cp-hero');
      if (hero && hero.dataset.sig === sig) return;

      const h1 = document.querySelector('.page-header-headings h1, #page-header h1, h1');
      const name = ((h1 && h1.textContent) || document.title).replace(/\s+/g, ' ').replace(/^Course:\s*/i, '').trim();

      if (!hero) {
        hero = el('div', 'cp-hero'); hero.id = 'cp-hero';
        const blk = headerBlock();
        if (blk && blk.parentElement) {
          blk.parentElement.insertBefore(hero, blk);
          blk.classList.add('cp-hdr-hidden');
          hero.classList.add(main.contains(hero) ? 'cp-hero-in' : 'cp-hero-out');
        } else {
          main.prepend(hero);
        }
      }
      hero.dataset.sig = sig;
      themeNode(hero, name, new URL(location.href).searchParams.get('id'));
      hero.textContent = '';

      const side = el('div', 'cp-hero-body');
      const heroCode = codeOf(name);
      const crumbLinks = [...document.querySelectorAll('.breadcrumb a')].filter((a) => !a.closest('#cp-hero')).slice(0, 2);
      if (crumbLinks.length) {
        const cr = el('div', 'cp-hero-crumbs');
        crumbLinks.forEach((a, i) => {
          if (i) cr.append(el('span', '', '/'));
          const l = el('a', '', a.textContent.trim());
          l.href = a.href;
          cr.append(l);
        });
        side.append(cr);
      }
      const title = el('div', 'cp-hero-title', heroCode ? cleanName(name) : name);
      title.setAttribute('role', 'heading');                         // Moodle's own heading is hidden, so this is the page title
      title.setAttribute('aria-level', '1');
      side.append(title);

      const facts = el('div', 'cp-hero-facts');
      const fact = (n, words) => { const f = el('span'); f.append(el('b', '', String(n)), ' ' + words); facts.append(f); };
      const s = (n) => (n === 1 ? '' : 's');
      if (heroCode) facts.append(el('span', '', heroCode));
      if (sections) fact(sections, (/weeks/.test(body.id) ? 'week' : 'topic') + s(sections));
      fact(total, 'item' + s(total));
      if (upcoming) fact(upcoming, `deadline${s(upcoming)} ahead`); else facts.append(el('span', '', 'No deadlines ahead'));
      if (assigns && known === assigns) fact(`${done} of ${assigns}`, `assignment${s(assigns)} submitted`);
      side.append(facts);
      hero.append(side, el('div', 'cp-hero-art'));
    }
    /* ---------- submission status (assignments) ---------- */
    const subKey = (id) => 'cp-sub-' + id;
    function cachedStatus(id) {
      try {
        const o = JSON.parse(localStorage.getItem(subKey(id)));
        if (o && Date.now() - o.t < 15 * 60e3) return o.s;
      } catch (e) { /* ignore */ }
      return null;
    }
    function saveStatus(id, st) {
      try { localStorage.setItem(subKey(id), JSON.stringify({ s: st, t: Date.now() })); } catch (e) { /* ignore */ }
    }
    function cmidOf(href) {
      try { return new URL(href, location.href).searchParams.get('id'); } catch (e) { return null; }
    }
    // works on a fetched document or on the live page
    function statusFromDoc(doc) {
      if (doc.querySelector('.submissionstatussubmitted')) return 'submitted';
      if (doc.querySelector('.submissionstatusdraft')) return 'draft';
      if (doc.querySelector('.submissionstatustable')) return 'none';
      return null;
    }
    // For assignments the completion tick proves nothing (you can tick it by hand, or it may only need a view),
    // so those are always judged by their real submission status.
    function doneByCompletion(li) {
      if (li.classList.contains('modtype_assign')) return false;
      if (li.querySelector('[data-toggletype="manual:undo"]')) return true;
      const ci = li.querySelector('[data-region="completion-info"]');
      return !!(ci && /^\s*Done\b/i.test(ci.textContent));
    }

    const inflight = new Set();
    const queue = [];
    let active = 0;
    function enqueue(li, id, href) {
      if (inflight.has(id)) return;
      inflight.add(id);
      queue.push({ li, id, href });
      pump();
    }
    function pump() {
      while (active < 2 && queue.length) {
        const j = queue.shift();
        active++;
        fetch(j.href, { credentials: 'same-origin' })
          .then((r) => (r.ok ? r.text() : null))
          .then((html) => {
            if (!html) return;
            const st = statusFromDoc(new DOMParser().parseFromString(html, 'text/html'));
            if (!st) return;
            saveStatus(j.id, st);
            j.li.dataset.cpSub = st;
            paint(j.li);
            refreshHero();
          })
          .catch(() => {})
          .finally(() => { active--; pump(); });
      }
    }

    function initStatus(li, link) {
      if (li.dataset.cpChecked || !li.dataset.cpTs) return;          // only activities with a date
      li.dataset.cpChecked = '1';
      if (doneByCompletion(li)) { li.dataset.cpSub = 'submitted'; return; }
      if (!li.classList.contains('modtype_assign') || !link) return;
      const id = cmidOf(link.href);
      if (!id) return;
      const cached = cachedStatus(id);
      if (cached) { li.dataset.cpSub = cached; return; }
      if (CHECK_SUBMISSIONS) enqueue(li, id, link.href);
    }

    // write only when something changed (keeps the MutationObserver quiet)
    function paint(li) {
      const st = li.dataset.cpSub;
      li.classList.toggle('cp-done', st === 'submitted');
      li.querySelectorAll('.cp-due').forEach((chip) => {
        const ts = +chip.dataset.ts;
        let c;
        if (st === 'submitted') c = { cls: 'done', txt: 'Submitted' };
        else if (st === 'draft') c = { cls: 'draft', txt: 'Draft, not submitted' };
        else if (st === 'none' && ts < Date.now()) c = { cls: 'miss', txt: 'Not submitted' };
        else c = chipFor(ts);
        const cls = 'cp-due ' + c.cls;
        if (chip.className !== cls) chip.className = cls;
        if (chip.textContent !== c.txt) chip.textContent = c.txt;
      });
    }

    function refreshHero() {
      const content = document.querySelector('.course-content');
      if (!content) return;
      let sections = 0, total = 0, assigns = 0, known = 0, done = 0, upcoming = 0;
      content.querySelectorAll('li.section.course-section').forEach((li) => {
        if (parseInt(li.dataset.number, 10) > 0) sections++;
      });
      content.querySelectorAll('li.activity').forEach((li) => {
        if (!li.classList.contains('modtype_label')) total++;
        const st = li.dataset.cpSub;
        if (li.classList.contains('modtype_assign') && li.dataset.cpTs) {
          assigns++;
          if (st) known++;
          if (st === 'submitted') done++;
        }
        const ts = +li.dataset.cpTs;
        if (ts > Date.now() && st !== 'submitted') upcoming++;
      });
      buildHero(sections, total, upcoming, assigns, known, done);
    }

    /* ---------- assignment page: a clear banner saying whether it is submitted ---------- */
    function enhanceAssign() {
      const box = document.querySelector('.submissionstatustable');
      if (!box) return;
      const st = statusFromDoc(document);
      const id = new URL(location.href).searchParams.get('id');
      if (st && id) saveStatus(id, st);                              // keeps the course page in sync
      if (!st || document.getElementById('cp-banner')) return;

      const cellText = (sel) => {
        const c = box.querySelector(sel);
        return c ? c.textContent.replace(/\s+/g, ' ').trim() : '';
      };
      const timing = cellText('td.earlysubmission, td.latesubmission');
      const when = (timing.match(/submitted\s+(.+)$/i) || [])[1] || timing;
      const files = [...box.querySelectorAll('td')].map((td) => td.textContent.match(/\b(\d+)\s+files?\b/i)).find(Boolean);
      const modified = cellText('td.submissionlastmodified');

      const cfg = {
        submitted: { icon: '✅', title: 'Submitted for grading' },
        draft:     { icon: '📝', title: 'Draft saved, not submitted yet', sub: 'Press “Submit assignment” when you’re ready.' },
        none:      { icon: '📤', title: 'Nothing submitted yet', sub: 'Upload your file, then submit it.' },
      }[st];
      if (st === 'submitted') {
        cfg.sub = [files && `${files[1]} file${files[1] === '1' ? '' : 's'}`, when, modified && 'last changed ' + modified].filter(Boolean).join(', ') || 'Nothing more to do here.';
      }

      const b = el('div', 'cp-banner ' + st);
      b.id = 'cp-banner';
      const txt = el('div');
      txt.append(el('div', 'cp-banner-title', cfg.title), el('div', '', cfg.sub));
      const ic = el('div', 'cp-banner-icon', cfg.icon);
      ic.setAttribute('aria-hidden', 'true');
      b.append(ic, txt);
      const h = box.querySelector('h2, h3, h4');
      if (h) h.after(b); else box.prepend(b);
    }

    function enhanceCourse() {
      const content = document.querySelector('.course-content');
      if (!content) return;
      const isWeeks = /weeks/.test(body.id);

      // sections
      content.querySelectorAll('li.section.course-section').forEach((li, idx) => {
        const n = parseInt(li.dataset.number, 10);
        const num = isNaN(n) ? idx : n;
        const hdr = li.querySelector('.course-section-header');
        const title = hdr && hdr.querySelector('.sectionname');
        if (!title || title.dataset.cpSec) return;
        title.dataset.cpSec = '1';
        const word = isWeeks ? 'Week' : 'Topic';
        // "Week 3: Loops", unless the teacher already wrote "Week 3" in the name
        if (num > 0 && !/^\s*(week|topic|lecture|unit|chapter)\b/i.test(title.textContent)) title.parentElement.insertBefore(el('span', 'cp-secbadge', `${word} ${num}:`), title);
        if (li.classList.contains('current') && !li.querySelector('[data-type="iscurrent"]')) title.after(el('span', 'cp-now', isWeeks ? 'This week' : 'Current'));
      });
      // activities + due-date chips + submission status
      content.querySelectorAll('li.activity').forEach((li) => {
        const link = li.querySelector('.activityname a, a.aalink');
        if (link && !li.dataset.cpName) li.dataset.cpName = getName(link);
        li.querySelectorAll('[data-region="activity-dates"] div').forEach((d) => {
          if (d.querySelector('div')) return;                         // skip wrappers
          if (d.dataset.cpDue) return;
          const txt = d.textContent.trim();
          if (!/^(Due|Closes?):/i.test(txt)) return;
          const dt = parseMoodleDate(txt.replace(/^[A-Za-z]+:\s*/, ''));
          if (!dt) return;
          const ts = dt.getTime();
          d.dataset.cpDue = ts;
          const chip = el('span', 'cp-due');
          chip.dataset.ts = ts;
          d.appendChild(chip);
          if (/^Due:/i.test(txt) || !li.dataset.cpTs) li.dataset.cpTs = ts;
        });
        initStatus(li, link);
        paint(li);
      });
      refreshHero();
    }

    /* ---------- zoom control (remembered) ---------- */
    if (isCourse || isMod) {
      const ZK = 'cp-zoom';
      let zoom = parseFloat(localStorage.getItem(ZK));
      if (!(zoom >= 0.6 && zoom <= 1.3)) zoom = 0.9;
      const pill = el('div'); pill.id = 'cp-zoom';
      const zbtn = (text, name) => { const b = el('button', '', text); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); return b; };
      const minus = zbtn('−', 'Zoom out'), plus = zbtn('+', 'Zoom in'), label = zbtn('', 'Reset zoom to 90%');
      label.className = 'cp-zoom-now';
      const setZoom = (z) => {
        zoom = Math.min(1.3, Math.max(0.6, Math.round(z * 100) / 100));
        root.style.setProperty('--cp-zoom', zoom);
        localStorage.setItem(ZK, zoom);
        label.textContent = Math.round(zoom * 100) + '%';
        label.setAttribute('aria-label', 'Zoom ' + label.textContent + ', reset to 90%');
      };
      minus.onclick = () => setZoom(zoom - 0.05);
      plus.onclick = () => setZoom(zoom + 0.05);
      label.onclick = () => setZoom(0.9);
      pill.append(minus, label, plus);
      document.body.appendChild(pill);
      setZoom(zoom);
    }

    /* =====================================================
       DEADLINE ALERT (button in the top bar, next to the bell)
    ===================================================== */
    const COURSES_KEY = 'cp-courses';
    let autoDone = false, autoT, scanning = false, lastScan = null;     // lastScan = { t, todo }

    // course list: live cards when visible, otherwise the list remembered from Home or My courses
    function liveCourses() {
      if (!isMyCourses && !document.querySelector('.cp-home-courses')) return [];                                       // the catalogue also lists courses you are not in
      return [...document.querySelectorAll('.cp-card')].map((c) => {
        const l = getLink(c);
        return l && { subject: l.title || getName(l), href: l.href || (l.closest('a') || {}).href };
      }).filter((c) => c && c.href);
    }
    function saveCourses() {
      const c = liveCourses();
      if (!c.length) return;
      try {
        const j = JSON.stringify(c);
        if (localStorage.getItem(COURSES_KEY) !== j) localStorage.setItem(COURSES_KEY, j);
      } catch (e) { /* ignore */ }
    }
    function getCourses() {
      const live = liveCourses();
      if (live.length) return live;
      try { return JSON.parse(localStorage.getItem(COURSES_KEY)) || []; } catch (e) { return []; }
    }

    async function fetchDoc(href) {
      const r = await fetch(href, { credentials: 'same-origin' });
      if (!r.ok) return null;
      return new DOMParser().parseFromString(await r.text(), 'text/html');
    }

    // run fn over list with at most n requests at once
    async function pool(list, n, fn) {
      let i = 0;
      await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
        while (i < list.length) await fn(list[i++]);
      }));
    }

    // all dated assignments in a fetched course page
    function scanCourse(doc, subject, force) {
      const out = [];
      doc.querySelectorAll('li.activity.modtype_assign').forEach((li) => {
        const link = li.querySelector('.activityname a, a.aalink');
        if (!link) return;
        let ts = null;
        li.querySelectorAll('[data-region="activity-dates"] div').forEach((d) => {
          if (d.querySelector('div')) return;
          const txt = d.textContent.trim();
          if (!/^Due:/i.test(txt)) return;
          const dt = parseMoodleDate(txt.replace(/^[A-Za-z]+:\s*/, ''));
          if (dt) ts = dt.getTime();
        });
        if (!ts) return;
        const href = new URL(link.getAttribute('href'), location.href).href;
        const id = cmidOf(href);
        out.push({
          name: getName(link), ts, href, id, subject,
          status: (!force && id && cachedStatus(id)) || null,
        });
      });
      return out;
    }

    // everything still pending: Moodle's own list first, reading each course page only if that is not available
    async function collect(force) {
      try { return await collectFast(); } catch (e) { LOG('deadline list not available, reading course pages:', e); }
      if (!getCourses().length) throw new Error('no courses known');
      return collectSlow(force);
    }
    async function collectFast() {
      return parseDeadlines(await ajax(DEADLINE_METHOD, deadlineBody()));
    }
    async function ajax(method, bodyText) {
      const key = [...document.scripts].map((x) => (x.textContent.match(/"sesskey":"([^"]+)"/) || [])[1]).find(Boolean);
      if (!key) throw new Error('no session key');
      const res = await fetch(ajaxPath(key, method), {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: bodyText,
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }

    // read every course, work out what is still pending (force = ignore the 15-minute status cache)
    async function collectSlow(force) {
      const items = [];
      await pool(getCourses(), 3, async (c) => {
        try {
          const doc = await fetchDoc(c.href);
          if (doc) items.push(...scanCourse(doc, c.subject, force));
        } catch (e) { /* ignore */ }
      });

      const now = Date.now();
      const recent = (a) => a.ts > now - 7 * 864e5;
      if (CHECK_SUBMISSIONS) {
        await pool(items.filter((a) => !a.status && a.id && recent(a)), 3, async (a) => {
          try {
            const doc = await fetchDoc(a.href);
            const st = doc && statusFromDoc(doc);
            if (st) { a.status = st; saveStatus(a.id, st); }
          } catch (e) { /* ignore */ }
        });
      }

      // upcoming (not submitted) + recently overdue and definitely not submitted
      return items
        .filter((a) => a.status !== 'submitted')
        .filter((a) => a.ts > now || (recent(a) && (a.status === 'none' || a.status === 'draft')))
        .sort((a, b) => a.ts - b.ts);
    }

    /* ---------- button ---------- */
    const alertPanel = () => document.getElementById('cp-alert');
    function setBtnOn(on) {
      const b = document.getElementById('cp-alert-btn');
      if (b) { b.classList.toggle('on', on); b.setAttribute('aria-expanded', String(on)); }
    }
    function updateBadge(n) {
      if (lastScan) showNext(lastScan.todo);
      const bd = document.querySelector('#cp-alert-btn .cp-al-badge');
      if (!bd) return;
      bd.textContent = n > 99 ? '99+' : String(n);
      bd.classList.toggle('show', n > 0);
      bd.parentElement.setAttribute('aria-label', 'Upcoming deadlines' + (n ? `, ${n} waiting` : ''));
    }
    // home page: "4 deadlines ahead, 1 overdue. Next: Problem set 5, today 09:06 PM". null = could not check
    function showNext(todo) {
      const p = document.getElementById('cp-home-next');
      if (!p) return;
      if (!todo) { p.textContent = ''; return; }
      const now = Date.now(), late = todo.filter((a) => a.ts < now).length, next = todo.filter((a) => a.ts >= now).sort((a, b) => a.ts - b.ts);
      if (!todo.length) { p.textContent = 'Nothing due. You’re all caught up.'; return; }
      const first = next[0], parts = [next.length && `${next.length} deadline${next.length > 1 ? 's' : ''} ahead`, late && `${late} overdue`].filter(Boolean);
      p.textContent = parts.join(', ') + '.';
      if (!first) return;
      const a = el('a', '', first.name), d = new Date(first.ts);
      a.href = first.href;
      const day = dayKey(first.ts) === dayKey(now) ? 'today' : dayKey(first.ts) === dayKey(dayFromNow(1)) ? 'tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
      p.append(el('br'), 'Next: ', a, `, ${day} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    }
    let openedFrom = null;                                       // the button that opened the panel: focus goes back there
    function closeAlert() {
      const p = alertPanel(), inside = p && p.contains(document.activeElement);
      if (p) p.remove();
      setBtnOn(false);
      const back = openedFrom && openedFrom.isConnected ? openedFrom : document.getElementById('cp-alert-btn');
      if (inside && back) back.focus({ preventScroll: true });
      openedFrom = null;
    }
    function newPanel() {
      const p = el('div', 'cp-alert');
      p.id = 'cp-alert';
      p.tabIndex = -1;
      p.setAttribute('role', 'dialog');
      p.setAttribute('aria-labelledby', 'cp-al-title');
      document.body.appendChild(p);
      return p;
    }
    // opened with a button: the keyboard moves into the panel (not when it opens by itself)
    function openByHand(e, open) {
      openedFrom = e.currentTarget;
      open();
      const p = alertPanel();
      if (p) p.focus({ preventScroll: true });
    }
    document.addEventListener('keydown', (e) => {
      const p = e.key === 'Escape' && !e.defaultPrevented && alertPanel(), at = document.activeElement;
      if (p && (p.contains(at) || at === document.body)) closeAlert();
    });

    function mountAlertBtn() {
      const bell = document.querySelector('#nav-notification-popover-container');
      let b = document.getElementById('cp-alert-btn');
      if (!b) {
        b = el('button', 'cp-alert-btn');
        b.id = 'cp-alert-btn';
        b.type = 'button';
        b.title = 'Upcoming deadlines';
        b.setAttribute('aria-label', 'Upcoming deadlines');
        b.append(icon('M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18'), el('span', 'cp-al-badge'));
        b.setAttribute('aria-expanded', String(!!alertPanel()));
        b.onclick = (e) => (alertPanel() ? closeAlert() : openByHand(e, () => openAlert(false)));
        if (lastScan) { /* keep badge after a re-mount */ setTimeout(() => updateBadge(lastScan.todo.length), 0); }
      }
      const host = bell ? bell.parentElement : document.querySelector('#usernavigation');
      if (host) {
        b.classList.remove('cp-alert-btn-fixed');
        if (b.parentElement !== host || (bell && b.nextElementSibling !== bell)) {
          if (bell) host.insertBefore(b, bell); else host.prepend(b);
        }
      } else if (!b.parentElement) {
        b.classList.add('cp-alert-btn-fixed');                   // fallback: floating, top right
        document.body.appendChild(b);
      }
    }

    /* ---------- panel ---------- */
    function icon(path) {
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      p.setAttribute('d', path);
      svg.append(p);
      return svg;
    }
    function toolBtn(label, path, onclick) {
      const b = el('button', 'cp-al-tool');
      b.type = 'button';
      b.title = label;
      b.setAttribute('aria-label', label);
      b.append(icon(path));
      b.onclick = onclick;
      return b;
    }
    // head = { title, note (small line under it), strip (the two-week calendar) }; nodes go in the scrolling list
    function setBody(panel, head, ...nodes) {
      const scan = panel.dataset.view === 'scan';
      const top = el('div', 'cp-al-head'), title = el('div', 'cp-al-title', head.title);
      title.id = 'cp-al-title';
      if (head.note) title.append(el('small', '', head.note));
      top.append(title,
        toolBtn('Check again', 'M20 11a8 8 0 1 0-.6 4M20 4v7h-7', () => (scan ? openScan() : openAlert(true))),
        toolBtn('Close', 'M6 6l12 12M18 6L6 18', closeAlert));
      const list = el('div', 'cp-al-list');
      list.append(...nodes);
      const foot = el('div', 'cp-al-foot'), other = el('button', '', scan ? 'Back to deadlines' : 'Find work I haven’t submitted');
      other.type = 'button';
      other.onclick = () => (scan ? openAlert(false) : openScan());
      foot.append(other);
      const inside = panel.contains(document.activeElement);
      panel.replaceChildren(top, ...(head.strip ? [head.strip] : []), list, foot);
      if (inside) panel.focus({ preventScroll: true });                    // the button you pressed was redrawn: do not lose your place
    }
    function message(text, hint) {
      const m = el('div', 'cp-al-msg', text);
      if (hint) m.append(el('p', '', hint));
      return m;
    }
    const setMessage = (panel, title, text, hint) => setBody(panel, { title }, message(text, hint));

    /* ---------- scan: every assignment you have not submitted, in every course ---------- */
    const HIDE_KEY = 'cp-scan-hidden';
    const hiddenIds = () => { try { return JSON.parse(localStorage.getItem(HIDE_KEY)) || []; } catch (e) { return []; } };
    let scanRun = 0;

    // Moodle's wording -> status. null = wording not recognised, so the assignment page itself is checked
    function statusFromText(t) {
      if (/^\s*(submitted|graded)/i.test(t)) return 'submitted';
      if (/draft/i.test(t)) return 'draft';
      if (/reopened/i.test(t)) return 'none';
      if (/^\s*(no (submission|attempt)|not submitted|nothing)/i.test(t)) return 'none';
      return null;
    }

    // a page of this site, or an error: a login or error page must never look like "nothing missing"
    async function scanDoc(path) {
      const res = await fetch(path, { credentials: 'same-origin' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      if (/\/login\//.test(res.url) || (doc.body && doc.body.id === 'page-login-index')) throw new Error('logged out');
      return doc;
    }

    const cellText = (c) => (c ? c.textContent.replace(/\s+/g, ' ').trim() : '');
    async function courseAssignments(c) {
      const id = cmidOf(c.href);
      const mk = (cmid, name, ts, status) => ({ id: cmid, name, ts, status, subject: c.subject, href: '/mod/assign/view.php?id=' + cmid });

      // 1. Moodle 5 overview page: one request, exact due time and status
      try {
        const doc = await scanDoc(`/course/overview.php?id=${id}&expand%5B%5D=assign`);
        const box = doc.querySelector('#assign_overview, [id^="assign_overview"]');
        const rows = box ? [...box.querySelectorAll('tr[data-mdl-overview-cmid]')] : [];
        const cell = (tr, k) => tr.querySelector(`[data-mdl-overview-item="${k}"]`);
        if (rows.length && rows.every((tr) => cell(tr, 'submissionstatus'))) {
          return rows.map((tr) => {
            const nm = cell(tr, 'name'), due = cell(tr, 'duedate');
            const link = nm && nm.querySelector('a');
            return mk(tr.dataset.mdlOverviewCmid, cellText(link) || (nm && nm.dataset.mdlOverviewValue) || 'Assignment',
              due && +due.dataset.mdlOverviewValue ? +due.dataset.mdlOverviewValue * 1000 : null, statusFromText(cellText(cell(tr, 'submissionstatus'))));
          });
        }
        if (doc.querySelector('#course-overview-page') && !box) return [];         // this course has no assignments
      } catch (e) { if (e.message === 'logged out') throw e; }

      // 2. older Moodle: the assignment list of the course (name | due date | submission | grade)
      try {
        const doc = await scanDoc(`/mod/assign/index.php?id=${id}`);
        const out = [];
        doc.querySelectorAll('table.generaltable tr').forEach((tr) => {
          const link = tr.querySelector('a[href*="/mod/assign/view.php"]');
          if (!link) return;
          const cells = [...tr.cells], at = cells.indexOf(link.closest('td,th'));
          const d = parseMoodleDate(cellText(cells[at + 1]));
          out.push(mk(cmidOf(link.getAttribute('href')), cellText(link), d ? d.getTime() : null, statusFromText(cellText(cells[at + 2]))));
        });
        if (out.length) return out;
      } catch (e) { if (e.message === 'logged out') throw e; }

      // 3. last resort: the course page; each assignment is then opened to read its status
      const doc = await scanDoc(c.href);
      if (!doc.querySelector('.course-content')) throw new Error('course page not readable');
      return [...doc.querySelectorAll('li.activity.modtype_assign')].map((li) => {
        const link = li.querySelector('.activityname a, a.aalink');
        if (!link) return null;
        const [known] = scanCourse({ querySelectorAll: () => [li] }, c.subject, true);
        return mk(cmidOf(link.getAttribute('href')), getName(link), known ? known.ts : null, null);
      }).filter(Boolean);
    }

    async function scanCourses() {
      try {
        const method = 'core_course_get_enrolled_courses_by_timeline_classification';
        const j = await ajax(method, JSON.stringify([{ index: 0, methodname: method,
          args: { offset: 0, limit: 0, classification: 'all', sort: 'fullname', customfieldname: '', customfieldvalue: '' } }]));
        const list = ((!j[0].error && j[0].data.courses) || []).filter(isCurrent)
          .map((c) => ({ subject: plain(c.fullname || c.shortname), href: '/course/view.php?id=' + c.id }));
        // plus every course shown on My courses, whatever its dates say
        const ids = new Set(list.map((c) => cmidOf(c.href)));
        getCourses().forEach((c) => { const id = cmidOf(c.href); if (id && !ids.has(id)) { ids.add(id); list.push(c); } });
        if (list.length) return list;
      } catch (e) { LOG('course list not available, using the remembered one:', e); }
      return getCourses();
    }

    async function openScan() {
      const run = ++scanRun;
      let panel = alertPanel();
      if (!panel) panel = newPanel();
      panel.dataset.view = 'scan';
      setBtnOn(true);
      // closed, switched to deadlines, or scanned again meanwhile -> stop drawing
      const mine = () => run === scanRun && alertPanel() === panel && panel.dataset.view === 'scan';
      const say = (text, hint) => { if (mine()) setMessage(panel, 'Looking for unsubmitted work', text, hint); };

      say('Getting your courses…');
      const courses = await scanCourses();
      if (!courses.length) { say('Your course list isn’t saved yet.', 'Open Home or My courses once, then scan again.'); return; }
      const items = [], failed = [];
      let done = 0, out = false;
      say(`Checked 0 of ${courses.length} courses…`);
      await pool(courses, 3, async (c) => {
        if (out || !mine()) return;
        try {
          const found = await courseAssignments(c);
          for (const a of found.filter((x) => !x.status)) {
            try { a.status = statusFromDoc(await scanDoc(a.href)); } catch (e) { if (e.message === 'logged out') throw e; }
          }
          items.push(...found);
        } catch (e) {
          if (e.message === 'logged out') out = true;
          LOG('scan failed for', c.subject, e);
          failed.push(cleanName(c.subject));
        }
        say(`Checked ${++done} of ${courses.length} courses…`);
      });
      if (!mine()) return;
      if (out) { say('You’re logged out.', 'Log in, then scan again.'); return; }
      renderScan(panel, items, failed, courses.map((c) => cleanName(c.subject)));
    }

    function renderScan(panel, items, failed, names) {
      const now = Date.now(), hidden = hiddenIds();
      const open = items.filter((a) => a.status !== 'submitted');
      const list = open.filter((a) => !hidden.includes(a.id));
      const redraw = () => {
        const at = panel.querySelector('.cp-al-list').scrollTop;
        renderScan(panel, items, failed, names);
        panel.querySelector('.cp-al-list').scrollTop = at;                 // stay where you were in the list
      };
      const nodes = [];
      const group = (title, rows) => {
        if (!rows.length) return;
        nodes.push(el('div', 'cp-al-group', title));
        rows.forEach((a) => {
          const row = todoRow(a, true);
          const x = el('button', 'cp-al-hide', 'Hide');
          x.type = 'button';
          x.title = 'Hide this one (for example, handed in on paper)';
          x.setAttribute('aria-label', 'Hide ' + a.name);
          x.onclick = (e) => {
            e.preventDefault(); e.stopPropagation();
            localStorage.setItem(HIDE_KEY, JSON.stringify([...hiddenIds(), a.id]));
            redraw();
          };
          row.append(x);
          nodes.push(row);
        });
      };
      const sure = list.filter((a) => a.status);
      group('Past the due date', sure.filter((a) => a.ts && a.ts < now).sort((a, b) => b.ts - a.ts));
      group('Still time', sure.filter((a) => a.ts && a.ts >= now).sort((a, b) => a.ts - b.ts));
      group('No due date', sure.filter((a) => !a.ts));
      group('Couldn’t read these, please check', list.filter((a) => !a.status));

      const total = items.length, sent = total - open.length;
      if (!list.length && !failed.length) nodes.push(message(total ? 'You’ve submitted everything.' : 'No assignments found in your courses.'));
      if (failed.length) nodes.push(el('div', 'cp-al-note', 'Not checked: ' + failed.join(', ') + '. Use the refresh button above to try again.'));
      if (list.length) nodes.push(el('div', 'cp-al-note', 'Handed something in on paper? Hide it and it won’t show here again.'));
      const checked = names.filter((n) => !failed.includes(n));
      if (checked.length) nodes.push(el('div', 'cp-al-note', 'Courses checked: ' + checked.join(', ')));
      if (open.length > list.length) {
        const back = el('button', 'cp-al-hide cp-al-unhide', `Show ${open.length - list.length} hidden`);
        back.type = 'button';
        back.onclick = () => { localStorage.removeItem(HIDE_KEY); redraw(); };
        nodes.push(back);
      }
      setBody(panel, { title: list.length ? `${list.length} not submitted` : 'Not submitted', note: total ? `${sent} of ${total} assignments submitted` : '' }, ...nodes);
    }

    const dayKey = (t) => new Date(t).toDateString();
    const dayFromNow = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };
    function dayName(t) {
      const s = new Date(t).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
      return dayKey(t) === dayKey(Date.now()) ? 'Today, ' + s : dayKey(t) === dayKey(dayFromNow(1)) ? 'Tomorrow, ' + s : s;
    }
    // urgency colour: overdue, less than a day, less than a week, later
    function toneOf(ts) {
      const ms = ts - Date.now();
      return !ts ? 'none' : ms < 0 ? 'late' : ms < 864e5 ? 'hot' : ms < 7 * 864e5 ? 'near' : 'far';
    }

    // showDate: the row is not under a day heading, so it shows the date instead of the time
    function todoRow(a, showDate) {
      const row = el('a', 'cp-al-row');
      row.href = a.href;
      row.dataset.tone = toneOf(a.ts);
      const left = el('div', 'cp-al-left', a.ts ? rel(Math.abs(a.ts - Date.now())) : '');
      left.append(el('small', '', !a.ts ? 'No date' : a.ts < Date.now() ? 'late' : 'left'));
      const mid = el('div', 'cp-al-mid');
      const name = el('div', 'cp-al-name', a.name);
      name.title = a.name;
      const sub = el('div', 'cp-al-sub');
      sub.append(el('span', '', cleanName(a.subject)));
      if (a.ts) {
        const d = new Date(a.ts);
        const when = el('time', '', showDate ? d.toLocaleDateString([], { day: 'numeric', month: 'short' }) : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        when.title = d.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        sub.append(when);
      }
      mid.append(name, sub);
      if (a.status === 'draft') mid.append(el('div', 'cp-al-draft', 'Draft saved, not submitted yet'));
      row.append(left, mid);
      return row;
    }

    // the next two weeks, one block per piece of work; a day with work jumps to it in the list
    function dayStrip(next, rows) {
      const strip = el('div', 'cp-al-days');
      for (let i = 0; i < 14; i++) {
        const t = dayFromNow(i), mine = next.filter((a) => dayKey(a.ts) === dayKey(t));
        const c = el(mine.length ? 'button' : 'div', 'cp-al-day');
        if (!i) c.dataset.today = '1';
        mine.slice(0, 4).forEach((a) => { const b = el('i'); b.dataset.tone = toneOf(a.ts); c.append(b); });
        c.append(el('b', '', String(new Date(t).getDate())), el('span', '', new Date(t).toLocaleDateString('en', { weekday: 'short' }).slice(0, 2)));
        if (mine.length) {
          c.type = 'button';
          c.setAttribute('aria-label', `${dayName(t)}: ${mine.length} due`);
          c.onclick = () => {
            const hit = mine.map((a) => rows.get(a)), list = hit[0].parentElement;
            list.scrollTop = hit[0].offsetTop - list.offsetTop - 34;           // 34 = room for the day heading
            hit.forEach((r) => { r.classList.add('cp-al-flash'); setTimeout(() => r.classList.remove('cp-al-flash'), 1200); });
          };
        }
        strip.append(c);
      }
      return strip;
    }

    function renderTodo(panel, todo) {
      if (!todo.length) { setMessage(panel, 'Nothing due', 'You’re all caught up.', 'New work shows up here as soon as it’s posted.'); return; }
      const now = Date.now();
      const late = todo.filter((a) => a.ts < now), next = todo.filter((a) => a.ts >= now);
      const rows = new Map(todo.map((a) => [a, todoRow(a, a.ts < now)]));
      const nodes = [];
      if (late.length) nodes.push(el('div', 'cp-al-group', 'Overdue'), ...late.map((a) => rows.get(a)));
      let day = '';
      next.forEach((a) => {
        if (dayKey(a.ts) !== day) { day = dayKey(a.ts); nodes.push(el('div', 'cp-al-group', dayName(a.ts))); }
        nodes.push(rows.get(a));
      });
      setBody(panel, {
        title: next.length ? `${next.length} deadline${next.length > 1 ? 's' : ''} ahead` : `${late.length} overdue`,
        note: next.length && late.length ? `${late.length} overdue` : '',
        strip: next.length ? dayStrip(next, rows) : null,
      }, ...nodes);
    }

    // open the panel; reuses the last result if it is under 3 minutes old, force = check everything again
    // quiet check when My courses loads: always updates the number, opens the panel only if something is close
    async function autoAlert(mayOpen = true) {
      if (scanning || alertPanel()) return;
      scanning = true;
      try {
        const todo = await collect(false);
        lastScan = { t: Date.now(), todo };
        updateBadge(todo.length);
      } catch (e) { LOG('deadline check failed:', e); } finally { scanning = false; }
      const waiting = alertPanel();
      if (waiting && waiting.dataset.view === 'scan') return;                              // you pressed the button while it was checking
      if (waiting || (mayOpen && lastScan && lastScan.todo.some((a) => a.ts < Date.now() + AUTO_OPEN_DAYS * 864e5))) openAlert(false);
    }

    async function openAlert(force) {
      let panel = alertPanel();
      if (!panel) panel = newPanel();
      panel.dataset.view = 'deadlines';
      setBtnOn(true);

      if (scanning) { setMessage(panel, 'Checking your deadlines…', 'This usually takes a few seconds.'); return; }
      if (!force && lastScan && Date.now() - lastScan.t < 3 * 60e3) { renderTodo(panel, lastScan.todo); return; }
      scanning = true;
      setMessage(panel, 'Checking your deadlines…', 'This usually takes a few seconds.');
      try {
        const todo = await collect(force);
        lastScan = { t: Date.now(), todo };
        updateBadge(todo.length);
        const cur = alertPanel();                                // may have been closed / re-opened meanwhile
        if (cur && cur.dataset.view !== 'scan') renderTodo(cur, todo);
      } catch (e) {
        const cur = alertPanel();
        if (cur && cur.dataset.view !== 'scan') setMessage(cur, 'Couldn’t check your courses', 'E-learning didn’t answer.', 'Check that you’re logged in, then use the refresh button above.');
      } finally {
        scanning = false;
      }
    }

    /* =====================================================
       RUN
    ===================================================== */
    function hideMore() {
      document.querySelectorAll('.primary-navigation .nav-item').forEach((li) => {
        if (/^\s*more\s*$/i.test(li.textContent)) li.style.setProperty('display', 'none', 'important');
      });
    }

    /* =====================================================
       HOME PAGE: one calm page built from what the site's own home page contains
       (campus photo, your courses, the MSA links, contact details)
    ===================================================== */
    const isHome = /^page-site-index/.test(body.id);
    // "FIND MSA STUDENT MAIL" -> "Find MSA student mail"
    const calmCase = (s) => {
      const t = s.replace(/\s+/g, ' ').replace(/\s*:\s*$/, '').trim().toLowerCase().replace(/\b(msa|faq|oct|it)\b/g, (x) => x.toUpperCase());
      return t.charAt(0).toUpperCase() + t.slice(1);
    };
    const HOME_ICONS = [
      [/mail/i, 'M3 6h18v12H3zM3 7l9 7 9-7'],
      [/safety|sheet|lab/i, 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9'],
      [/rule|regulation/i, 'M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3'],
      [/zone|portal|student/i, 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6'],
      [/./, 'M10 14l10-10M14 4h6v6M18 14v6H4V6h6'],
    ];
    // your first name, from the user menu ("260195 Firstname ...")
    function firstName() {
      const u = document.querySelector('#usernavigation .usermenu, #usernavigation [data-region="usermenu"], #usernavigation');
      const n = u && u.querySelector('[role="img"][aria-label], .userinitials[title], img.userpicture[title], img.userpicture[alt], [role="img"][title]');
      const t = n ? n.getAttribute('aria-label') || n.getAttribute('title') || n.getAttribute('alt') || '' : '';
      return (t.replace(/^[\s\d]+/, '').split(/\s+/)[0] || '').replace(/[^\p{L}'-]/gu, '');
    }

    function buildHome() {
      const photos = [...document.querySelectorAll('#slider1 .carousel-item img')].map((i) => i.src).filter(Boolean);
      const boxes = [...document.querySelectorAll('#block02 .single-icon-box')];
      if (!photos.length && !boxes.length) throw new Error('home page looks different');
      const home = el('main', 'cp-home');
      home.id = 'cp-home';
      const link = (href, text, cls) => { const a = el('a', cls, text); a.href = href; return a; };
      const guest = body.classList.contains('notloggedin');

      /* ---------- campus photo with the greeting panel on its lower edge ---------- */
      const hero = el('section', 'cp-home-hero');
      if (photos.length) {
        const pic = el('div', 'cp-home-photo');
        // the first four are wide campus views; a different one each day instead of a moving slideshow
        const wide = photos.slice(0, 4);
        pic.style.setProperty('--campus', `url("${wide[Math.floor(Date.now() / 864e5) % wide.length]}")`);
        pic.setAttribute('role', 'img');
        pic.setAttribute('aria-label', 'MSA University campus');
        hero.append(pic);
      }
      const desk = el('div', 'cp-home-desk');
      const hello = el('div', 'cp-home-hello');
      const hr = new Date().getHours(), name = guest ? '' : firstName();
      const part = hr < 5 ? 'Good evening' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
      hello.append(
        el('h1', '', guest ? 'Welcome to MSA E-Learning' : part + (name ? ', ' + name : '')),
        el('p', '', guest ? 'Log in to see your courses and deadlines.' : new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))
      );
      if (!guest) {
        const next = el('p', 'cp-home-next', 'Checking your deadlines…');
        next.id = 'cp-home-next';
        next.setAttribute('role', 'status');
        hello.append(next);
      }
      const find = el('form', 'cp-home-search');
      find.action = '/course/search.php';
      find.setAttribute('role', 'search');
      const q = el('input', 'form-control');
      q.type = 'search'; q.name = 'q'; q.placeholder = 'Search all courses'; q.setAttribute('aria-label', 'Search all courses');
      const go = el('button', 'btn btn-secondary', 'Search');
      go.type = 'submit';
      find.append(q, go);
      const acts = el('div', 'cp-home-acts');
      const act = (text, cls, fn) => { const b = el('button', 'btn ' + cls, text); b.type = 'button'; b.onclick = fn; return b; };
      if (guest) acts.append(link('/login/index.php', 'Log in', 'btn btn-primary'));
      else {
        acts.append(
          act('See my deadlines', 'btn-primary', (e) => openByHand(e, () => openAlert(false))),
          act('Find work I haven’t submitted', 'btn-secondary', (e) => openByHand(e, openScan))
        );
      }
      const guide = [...document.querySelectorAll('#navbarhy .nav-link')].find((a) => /guide/i.test(a.textContent));
      if (guide) acts.append(link(guide.href, 'E-Learning guide', 'btn btn-secondary cp-home-guide'));   // phones only: wider screens have it in the menu
      desk.append(hello, find, acts);
      hero.append(desk);
      home.append(hero);

      /* ---------- your courses: the theme keeps this list in a window that never opens ---------- */
      const list = document.querySelector('#frontpage-course-list');
      const mine = list ? [...list.querySelectorAll('.coursebox .coursename a[href*="course/view.php"]')] : [];
      if (mine.length) {
        const sec = el('section', 'cp-home-sec');
        const top = el('div', 'cp-home-top');
        top.append(el('h2', '', 'Your courses'), link('/course/index.php', 'All courses', 'btn btn-secondary btn-sm'));
        const grid = el('div', 'cp-home-courses');
        mine.forEach((a) => {
          const card = el('div', 'card course-card'), cbody = el('div', 'card-body');
          card.dataset.region = 'course-content';
          cbody.append(link(a.href, a.textContent.trim(), 'aalink coursename'));
          card.append(cbody);
          grid.append(card);
        });
        sec.append(top, grid);
        home.append(sec);
        list.remove();                                                   // so the same course is not listed twice
      }

      /* ---------- the MSA links ---------- */
      const items = boxes.map((b) => ({
        name: calmCase((b.querySelector('.iconbox-content-heading') || {}).textContent || ''),
        text: ((b.querySelector('.iconbox-content-body p') || {}).textContent || '').replace(/\s+/g, ' ').trim()
          .replace(/\b[A-Z]{4,}\b/g, (w) => w.toLowerCase()),
        href: (b.querySelector('a.hybtn, a[href]') || {}).href,
      })).filter((x) => x.name && x.href);
      if (items.length) {
        const sec = el('section', 'cp-home-sec');
        sec.append(el('h2', '', 'MSA services'));
        const ul = el('ul', 'cp-home-links');
        items.forEach((x) => {
          const a = link(x.href, null, 'cp-home-link'), t = el('span', 'cp-home-text');
          t.append(el('strong', '', x.name), el('span', '', x.text));
          const ic = el('span', 'cp-home-icon');
          ic.append(icon(HOME_ICONS.find(([re]) => re.test(x.name))[1]));
          a.append(ic, t);
          const li = el('li');
          li.append(a);
          ul.append(li);
        });
        sec.append(ul);
        home.append(sec);
      }

      /* ---------- contact details and links ---------- */
      const foot = el('footer', 'cp-home-foot');
      const cols = el('div', 'cp-home-cols');
      const about = el('div');
      const site = document.querySelector('#block20 .footer-site-name'), addr = document.querySelector('#block20 .footer-dec');
      about.append(el('h2', '', site ? site.textContent.replace(/\s+/g, ' ').trim().replace(/CAMPUS/, 'campus').replace(/6TH OCT\./, '6th October') : 'MSA University'));
      if (addr) about.append(el('p', '', addr.textContent.replace(/\s*Hotline[\s\S]*$/i, '').replace(/\s+/g, ' ').trim()));
      cols.append(about);
      document.querySelectorAll('#block20 .footer-widget').forEach((w) => {
        const menu = w.querySelector('.footer-menu'), h = w.querySelector('h6');
        if (!menu || !h) return;
        const c = el('div'), ul = el('ul');
        menu.querySelectorAll('a').forEach((a) => {
          const t = a.textContent.replace(/\s+/g, ' ').trim(), m = t.match(/^([^:]+):\s*(.+)$/), li = el('li');
          const mail = m && /@/.test(m[2]), tel = m && /line/i.test(m[1]);
          if (mail) li.append(m[1] + ': ', link('mailto:' + m[2], m[2]));                         // these were dead links
          else if (tel) { li.append(m[1] + ': '); m[2].split(/\s*\/\s*/).forEach((n, i) => { if (i) li.append(' / '); li.append(link('tel:' + n.replace(/[^\d+]/g, ''), n)); }); }
          else if (m) li.append(t);
          else li.append(link(a.href, calmCase(t)));
          ul.append(li);
        });
        c.append(el('h2', '', calmCase(h.textContent)), ul);
        cols.append(c);
      });
      const base = el('div', 'cp-home-base'), soc = el('ul');
      const SITES = { 'facebook.com': 'Facebook', 'x.com': 'X', 'twitter.com': 'X', 'linkedin.com': 'LinkedIn', 'instagram.com': 'Instagram', 'youtube.com': 'YouTube' };
      document.querySelectorAll('.social-links a[href^="http"]').forEach((a) => {
        const label = SITES[new URL(a.href).hostname.replace(/^www\./, '')];
        if (label) { const li = el('li'); li.append(link(a.href, label)); soc.append(li); }
      });
      const copy = document.querySelector('.copyright-area .small');
      base.append(soc);
      if (copy) base.append(el('p', '', copy.textContent.replace(/\s+/g, ' ').trim()));
      foot.append(cols, base);
      home.append(foot);

      /* ---------- one header instead of two ---------- */
      const logo = document.querySelector('#navnarhy_top img.logo'), bar = document.querySelector('#navbarhy .container-fluid');
      if (logo && bar) {
        const a = link('/?redirect=0', null, 'cp-home-logo'), i = el('img');
        i.src = logo.src; i.alt = 'MSA University';
        a.append(i);
        const burger = bar.querySelector('.navbar-toggler');
        if (burger) burger.after(a); else bar.prepend(a);
      }
      const first = document.querySelector('#slider1, #block01, #block02');
      first.parentElement.insertBefore(home, first);
      body.classList.add('cp-has-home');
    }
    if (isHome) {
      try { buildHome(); } catch (e) { body.classList.add('cp-home-off'); LOG('home page left as it is:', e.message); }
    }

    /* ---------- hide the top bar for a full page (remembered): one small tab on its lower edge, which stays when the bar is gone ---------- */
    function mountBarBtn() {
      const bar = document.querySelector('#navbarhy, nav.navbar.fixed-top');
      if (!bar) { root.classList.remove('cp-nobar'); return; }             // a page without a bar has nothing to hide or bring back
      let b = document.getElementById('cp-bar-btn');
      const label = () => {
        const text = root.classList.contains('cp-nobar') ? 'Show top bar' : 'Hide top bar';
        b.title = text;
        b.setAttribute('aria-label', text);
      };
      if (!b) {
        b = el('button');
        b.id = 'cp-bar-btn';
        b.type = 'button';
        b.append(icon('M6 15l6-6 6 6'));
        b.onclick = () => {
          const hidden = root.classList.toggle('cp-nobar');
          try { localStorage.setItem('cp-bar-hidden', hidden ? '1' : '0'); } catch (e) { /* ignore */ }
          label();
        };
        label();
        body.prepend(b);
        window.addEventListener('resize', mountBarBtn);
      }
      const h = bar.offsetHeight + 'px';
      if (h !== '0px' && root.style.getPropertyValue('--cp-bar-h') !== h) root.style.setProperty('--cp-bar-h', h);
    }

    const run = () => {
      hideMore();
      fixInlineColours();
      if (enableCards) { enhance(); saveCourses(); }
      mountAlertBtn();
      mountBarBtn();
      if (isCourse) { enhanceCourse(); stripPhotos(); }
      if (isAssign) enhanceAssign();
      // on My courses / Dashboard: once the cards have loaded, open the deadline panel automatically (one time)
      if (document.getElementById('cp-home-next') && !autoDone) {
        autoDone = true;
        autoAlert(false).then(() => { if (!lastScan) showNext(null); });       // fills in the greeting and the number; the panel stays closed
      }
      if (isMyCourses && !autoDone) {
        clearTimeout(autoT);
        autoT = setTimeout(() => {
          if (!document.querySelector('.cp-card')) return;
          autoDone = true;
          autoAlert();
        }, 1500);
      }
    };
    let t;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(run, 200); })
      .observe(document.body, { childList: true, subtree: true });
    run();
    setInterval(() => { if (!document.hidden) run(); }, 60e3);     // keeps "2h left" labels current
    LOG('v8.8 loaded | ' + (isCourse ? 'course page' : enableCards ? 'cards ON' : 'no cards on this page'));
  }

  /* =====================================================
     AUTO LOGIN (merged from "MSA E-Learning Auto Login" v1.8)
     Only runs on e-learning.msa.edu.eg. The saved login is also used by the
     notifier to log in silently in the background when the session expires.
  ===================================================== */
  const USER_KEY = 'msa_username';
  const PASS_KEY = 'msa_password';
  const PENDING_KEY = 'msa_pending_login';   // typed on the login page, held for up to 10 minutes until you answer the question
  const NO_SAVE_KEY = 'msa_no_save';         // you answered "Don't save": do not ask again
  const PAUSE_KEY = 'msa_paused';            // you logged out yourself: stay logged out until you log in again

  function saveLogin(u, p) {
    GM_setValue(USER_KEY, u);
    GM_setValue(PASS_KEY, p);
    GM_setValue('msa_bg_login', JSON.stringify({ t: 0, fails: 0 }));
    GM_setValue(PAUSE_KEY, false);
    GM_deleteValue(NO_SAVE_KEY);
    GM_deleteValue(PENDING_KEY);
  }

  // A small question card on the e-learning site. onYes gets the field values and returns an error text, or '' to close.
  function siteCard({ title, text, fields = [], yes, no, onYes, onNo }) {
    const old = document.getElementById('msa-card-host');
    if (old) old.remove();
    const make = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; return n; };
    const host = make('div');
    host.id = 'msa-card-host';
    host.style.cssText = 'position:fixed;left:18px;bottom:18px;z-index:2147483647;';
    const css = make('style');
    css.textContent = `
      :host { all: initial; }
      form { ${LIGHT} box-sizing: border-box; width: 370px; max-width: calc(100vw - 36px); margin: 0; padding: 16px 18px; border: 1px solid var(--cp-line); border-radius: 14px;
        background: var(--cp-card); color: var(--cp-ink); box-shadow: 0 14px 34px rgba(var(--cp-shadow), .4); font: 15px/1.5 ${FONT}; direction: ltr; text-align: left; }
      form.dark { ${DARK} color-scheme: dark; }
      b { display: block; font-size: 1.05rem; } p { margin: 4px 0 13px; font-size: .9rem; color: var(--cp-soft); }
      label { display: block; margin: 0 0 11px; font-size: .87rem; font-weight: 600; }
      input { display: block; box-sizing: border-box; width: 100%; margin-top: 4px; padding: 9px 11px; border: 1px solid var(--cp-soft); border-radius: 9px; background: var(--cp-raise); color: var(--cp-ink); font: inherit; font-weight: 400; }
      .err { margin: 0 0 11px; color: var(--cp-late); font-weight: 600; } .err:empty { display: none; }
      div { display: flex; flex-wrap: wrap; gap: 8px; }
      button { padding: 8px 15px; border: 1px solid var(--cp-line); border-radius: 10px; background: none; color: inherit; font: 600 .92rem/1.5 ${FONT}; cursor: pointer; }
      button { transition: scale .2s ease, box-shadow .2s ease; } button:hover { background: var(--cp-raise); scale: 1.05; box-shadow: var(--cp-pop); } button:active { scale: .98; }
      .yes { border-color: var(--cp-brand); background: var(--cp-brand); color: var(--cp-on-brand); } .yes:hover { background: var(--cp-brand-hi); }
      :focus-visible { outline: 2px solid var(--cp-brand); outline-offset: 2px; }`;
    const form = make('form', isDarkSite() ? 'dark' : '');
    form.setAttribute('aria-label', title);
    const inputs = fields.map((f) => {
      const i = make('input');
      i.type = f.type; i.value = f.value; i.autocomplete = 'off'; i.spellcheck = false; i.autocapitalize = 'none';
      return i;
    });
    const err = make('p', 'err');
    err.setAttribute('role', 'alert');
    const row = make('div'), y = make('button', 'yes', yes), n = make('button', '', no);
    y.type = 'submit'; n.type = 'button';
    row.append(y, n);
    form.append(make('b', '', title), make('p', '', text), ...fields.map((f, k) => { const l = make('label', '', f.label); l.append(inputs[k]); return l; }), err, row);
    form.onsubmit = (e) => {
      e.preventDefault();
      const problem = onYes(inputs.map((i) => i.value));
      if (problem) err.textContent = problem; else host.remove();
    };
    n.onclick = () => { host.remove(); if (onNo) onNo(); };
    ['keydown', 'keypress', 'keyup'].forEach((k) => form.addEventListener(k, (e) => e.stopPropagation()));     // typing must not trigger page shortcuts
    host.attachShadow({ mode: 'closed' }).append(css, form);
    document.documentElement.append(host);
    if (inputs.length) (inputs[0].value ? inputs[inputs.length - 1] : inputs[0]).focus();
  }

  // Tampermonkey menu: set / forget the saved login without touching the login form at all
  function registerLoginMenu() {
    GM_registerMenuCommand('Set / change saved e-learning login', () => {
      // a password box is only ever shown on the e-learning site: any other site could read what you type on it
      if (!onSite) {
        if (confirm('For safety, your password can only be typed on the e-learning site.\n\nOpen it now? Then choose this again from the menu there.')) window.open('https://e-learning.msa.edu.eg/', '_blank');
        return;
      }
      siteCard({
        title: 'Save your e-learning login',
        text: 'It’s stored on this computer without encryption, so don’t do this on a shared one.',
        fields: [{ label: 'Username', type: 'text', value: GM_getValue(USER_KEY, '') || '' }, { label: 'Password', type: 'password', value: '' }],
        yes: 'Save login', no: 'Cancel',
        onYes: ([u, p]) => {
          if (!u.trim() || !p) return 'Fill in both boxes.';
          saveLogin(u.trim(), p);
          return '';
        },
      });
    });
    GM_registerMenuCommand('Forget saved login', () => {
      GM_deleteValue(USER_KEY);
      GM_deleteValue(PASS_KEY);
      GM_deleteValue(PENDING_KEY);
      alert('Saved login removed.');
    });
    GM_registerMenuCommand('Auto login: show status', () => {
      const u = GM_getValue(USER_KEY, '');
      alert(u && GM_getValue(PASS_KEY, '')
        ? 'A login is saved for: ' + u
        : 'No login is saved yet. Use "Set / change saved e-learning login", or log in on the login page and answer "Save login".');
    });
  }

  /* =====================================================
     AUTO LOGIN (merged from "MSA E-Learning Auto Login")
     Only runs on e-learning.msa.edu.eg. The saved login is also used by the
     notifier to log in silently in the background when the session expires.
  ===================================================== */
  function initAutoLogin() {
    const TRIED_FLAG = 'msa_autologin_tried';
    const REDIR_FLAG = 'msa_autologin_redir';
    const log = (...a) => console.log('[MSA autologin]', ...a);
    const isLoginPage = location.pathname.startsWith('/login/');

    // logging out yourself pauses auto login and the background checks
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href*="/login/logout.php"]');
      if (a) { GM_setValue(PAUSE_KEY, true); log('manual logout: auto login paused'); }
    }, true);

    const loggedIn = !document.body.classList.contains('notloggedin') &&
      !!document.querySelector('a[href*="logout.php"], .usermenu, #user-menu-toggle, [data-region="usermenu"]');
    let pending = null;
    try { pending = JSON.parse(GM_getValue(PENDING_KEY, 'null')); } catch (e) { /* ignore */ }
    if (pending && Date.now() - pending.t > 10 * 60e3) { GM_deleteValue(PENDING_KEY); pending = null; }      // never answered: forget it
    if (loggedIn && !isLoginPage) {
      GM_setValue(PAUSE_KEY, false);
      // the login you typed worked: keep it only if you say so
      if (pending) {
        const had = GM_getValue(USER_KEY, '') && GM_getValue(PASS_KEY, '');
        if (GM_getValue(USER_KEY, '') === pending.u && GM_getValue(PASS_KEY, '') === pending.p) GM_deleteValue(PENDING_KEY);
        else {
          siteCard({
            title: had ? 'Replace your saved login with this one?' : 'Save this login on this computer?',
            text: 'You’ll be logged back in automatically. It’s stored without encryption, so say no on a shared computer.',
            yes: 'Save login', no: 'Don’t save',
            onYes: () => { saveLogin(pending.u, pending.p); log('login saved'); return ''; },
            onNo: () => { GM_deleteValue(PENDING_KEY); if (!had) GM_setValue(NO_SAVE_KEY, true); },
          });
        }
      }
    }
    // recent attempts in this tab (last minute) - stops any possible loop
    const getHist = (key) => {
      try {
        const p = JSON.parse(sessionStorage.getItem(key) || '[]');
        return Array.isArray(p) ? p.filter((t) => Date.now() - t < 60000) : [];
      } catch (e) { return []; }
    };
    const pushHist = (key, h) => {
      h.push(Date.now());
      try { sessionStorage.setItem(key, JSON.stringify(h)); } catch (e) { /* ignore */ }
    };

    // Moodle shows "Your session has timed out" in the same box as a wrong password; only the second is a failed login
    const loginFailed = () => [...document.querySelectorAll('#loginerrormessage, .loginerrors, .alert-danger')]
      .some((n) => !/timed\s*out|session (has )?expired|انتهت/i.test(n.textContent));

    function findElements() {
      const passInput = document.querySelector('input[type="password"]');
      if (!passInput) return null;
      const form = passInput.closest('form');
      if (!form) return null;
      const userInput =
        form.querySelector('#username, input[name="username"], #login_form__username') ||
        form.querySelector('input[type="text"], input[type="email"]');
      // prefer the real "Log in" button over any other button in the form
      const buttons = [...form.querySelectorAll('button, input[type="submit"], input[type="button"]')]
        .filter((b) => b.type !== 'reset');
      const label = (b) => (b.textContent || b.value || '').trim();
      const submitBtn =
        form.querySelector('#loginbtn') ||
        buttons.find((b) => /log\s*in|sign\s*in|دخول|تسجيل/i.test(label(b)) && !/forgot|reset|نسيت/i.test(label(b))) ||
        form.querySelector('button[type="submit"], input[type="submit"], button.smscButton') ||
        buttons[0];
      if (!userInput || !submitBtn) return null;
      return { form, userInput, passInput, submitBtn };
    }

    // Not on the login page: if we are logged out, jump to the login page
    if (!isLoginPage) {
      setTimeout(() => {
        const hasLogout = !!document.querySelector('a[href*="logout.php"]');
        const hasUserMenu = !!document.querySelector('.usermenu, #user-menu-toggle, [data-region="usermenu"]');
        const loginLink =
          document.querySelector('a[href*="/login/index.php"]') ||
          Array.from(document.querySelectorAll('a')).find((a) => /^\s*log\s*in\s*$/i.test(a.textContent));
        const loggedOut = document.body.classList.contains('notloggedin') || (!hasLogout && !hasUserMenu);
        if (GM_getValue(PAUSE_KEY, false)) { log('paused after a manual logout'); return; }
        if (loginLink && loggedOut) {
          const h = getHist(REDIR_FLAG);
          if (h.length >= 3) { log('too many redirects to the login page, stopping'); return; }
          pushHist(REDIR_FLAG, h);
          log('logged out, clicking the Log in button');
          loginLink.click();
        } else {
          log('no redirect: loginLink =', !!loginLink, ', hasLogout =', hasLogout, ', hasUserMenu =', hasUserMenu);
        }
      }, 500);
      return;
    }

    // On the login page: wait up to 15 seconds for the form to appear
    let attempts = 0;
    const timer = setInterval(() => {
      const els = findElements();
      attempts++;
      if (els) {
        clearInterval(timer);
        log('login form found');
        fillAndSubmit(els);
      } else if (attempts >= 75) {
        clearInterval(timer);
        log('no login form on this page');
        sessionStorage.removeItem(TRIED_FLAG);
      }
    }, 200);

    function fillAndSubmit({ form, userInput, passInput, submitBtn }) {
      function setValue(input, value) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }

      // same look as the deadline panel and the pop-ups
      const BANNER_CSS = `
        #msa-autologin-banner {
          ${LIGHT}
          display: flex; align-items: flex-start; gap: 12px; box-sizing: border-box; width: 100%; max-width: 420px;
          margin: 0 auto 18px; padding: 14px 16px; border: 1px solid var(--cp-line); border-radius: 14px; background: var(--cp-raise); color: var(--cp-ink);
          text-align: left; direction: ltr; font-family: ${FONT};
        }
        html.cp-dark #msa-autologin-banner { ${DARK} }
        #msa-autologin-banner .msa-al-ico { flex: none; width: 26px; font-size: 22px; line-height: 1.1; }
        #msa-autologin-banner .msa-al-spin {
          width: 20px; height: 20px; box-sizing: border-box; border-radius: 50%;
          border: 3px solid var(--cp-line); border-top-color: var(--cp-brand); animation: msa-al-spin .8s linear infinite;
        }
        #msa-autologin-banner .msa-al-mid { flex: 1; min-width: 0; }
        #msa-autologin-banner .msa-al-title { font-size: 15px; font-weight: 700; line-height: 1.3; }
        #msa-autologin-banner .msa-al-text { margin-top: 3px; font-size: 13.5px; line-height: 1.45; color: var(--cp-soft); }
        #msa-autologin-banner button {
          display: inline-block; width: auto; height: auto; margin: 10px 0 0; padding: 7px 14px; border: 1px solid var(--cp-brand); border-radius: 10px; cursor: pointer;
          background: var(--cp-brand); color: var(--cp-on-brand); font: 600 13.5px/1.4 ${FONT}; text-transform: none; letter-spacing: normal; box-shadow: none;
        }
        #msa-autologin-banner button { transition: scale .2s ease, box-shadow .2s ease; }
        #msa-autologin-banner button:hover { background: var(--cp-brand-hi); scale: 1.05; box-shadow: var(--cp-pop); }
        #msa-autologin-banner button:focus-visible { outline: 2px solid var(--cp-brand); outline-offset: 2px; }
        #msa-autologin-banner button.quiet { border-color: var(--cp-line); background: none; color: var(--cp-ink); }
        #msa-autologin-banner button.quiet:hover { background: var(--cp-near-bg); }
        @keyframes msa-al-spin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { #msa-autologin-banner .msa-al-spin { animation-duration: 3s; } }
      `;
      // icon = null shows a spinner; button = { id, text, quiet, onClick }
      function addBanner({ icon, title, text, button }) {
        if (!document.getElementById('msa-autologin-style')) {
          const st = document.createElement('style');
          st.id = 'msa-autologin-style';
          st.textContent = BANNER_CSS;
          document.head.append(st);
        }
        const old = document.getElementById('msa-autologin-banner');
        if (old) old.remove();
        const div = (cls, txt) => {
          const n = document.createElement('div');
          n.className = cls;
          if (txt) n.textContent = txt;
          return n;
        };
        const box = div('');
        box.id = 'msa-autologin-banner';
        box.setAttribute('role', 'status');
        const ico = div('msa-al-ico', icon);
        ico.setAttribute('aria-hidden', 'true');
        if (!icon) ico.append(div('msa-al-spin'));
        const mid = div('msa-al-mid');
        mid.append(div('msa-al-title', title), div('msa-al-text', text));
        if (button) {
          const b = document.createElement('button');
          b.id = button.id; b.type = 'button'; b.textContent = button.text;
          if (button.quiet) b.className = 'quiet';
          b.addEventListener('click', button.onClick);
          mid.append(b);
        }
        box.append(ico, mid);
        form.insertAdjacentElement('beforebegin', box);
      }
      const resetButton = {
        id: 'msa-reset', text: 'Reset saved login', quiet: true,
        onClick: () => {
          GM_deleteValue(USER_KEY);
          GM_deleteValue(PASS_KEY);
          sessionStorage.removeItem(TRIED_FLAG);
          location.reload();
        },
      };

      const savedUser = GM_getValue(USER_KEY);
      const savedPass = GM_getValue(PASS_KEY);

      // remember what you type; once the site accepts it you are asked whether to save it
      const learnLogin = () => {
        const keep = () => {
          const f = findElements() || { userInput, passInput };
          if (f.userInput.value && f.passInput.value) {
            GM_setValue(PENDING_KEY, JSON.stringify({ u: f.userInput.value, p: f.passInput.value, t: Date.now() }));
          }
        };
        form.addEventListener('submit', keep, true);
        submitBtn.addEventListener('click', keep, true);
        form.addEventListener('keydown', (e) => { if (e.key === 'Enter') keep(); }, true);
      };
      if (loginFailed()) GM_deleteValue(PENDING_KEY);

      // nothing saved yet: learn the login when you press the button
      if (!savedUser || !savedPass) {
        if (GM_getValue(NO_SAVE_KEY, false)) {               // you said no before: do not keep what you type, do not ask again
          addBanner({ icon: '🔑', title: 'Auto login is off', text: 'Your login isn’t saved on this computer.',
            button: { id: 'msa-ask', text: 'Ask me again', quiet: true, onClick: () => { GM_deleteValue(NO_SAVE_KEY); location.reload(); } } });
          return;
        }
        addBanner({ icon: '🔑', title: 'Want to stay logged in?',
          text: 'After you log in, you’ll be asked if you want your login saved. Nothing is saved unless you say yes.' });
        learnLogin();
        return;
      }

      // you logged out yourself: wait until you want to come back
      if (GM_getValue(PAUSE_KEY, false)) {
        learnLogin();
        addBanner({ icon: '👋', title: 'You logged out',
          text: 'Auto login and notifications are paused until you log in again.',
          button: { id: 'msa-resume', text: 'Log me in', onClick: () => { GM_setValue(PAUSE_KEY, false); location.reload(); } } });
        return;
      }

      // Loop guard: stop if Moodle shows a login error, or after 3 tries in a minute
      const history = getHist(TRIED_FLAG);
      const hasError = loginFailed();
      if (hasError || history.length >= 3) {
        log('not auto-filling. error shown:', hasError, ', recent tries:', history.length);
        learnLogin();
        addBanner({ icon: '⚠️', title: 'Auto login didn’t work',
          text: 'Type the correct details below. You can then replace the saved ones.', button: resetButton });
        return;
      }

      pushHist(TRIED_FLAG, history);
      addBanner({ icon: null, title: 'Logging you in…', text: 'Using your saved login.', button: resetButton });

      let tries = 0;
      let stable = 0;
      const filler = setInterval(() => {
        tries++;
        const cur = findElements();   // look the fields up again, in case the page replaced them
        if (!cur) return;

        if (cur.userInput.value !== savedUser) setValue(cur.userInput, savedUser);
        if (cur.passInput.value !== savedPass) setValue(cur.passInput, savedPass);

        if (cur.userInput.value === savedUser && cur.passInput.value === savedPass) stable++;
        else stable = 0;

        if (stable >= 4) {
          clearInterval(filler);
          log('fields filled and stable, submitting');
          cur.submitBtn.click();
          // if the click did nothing (a script blocked it), submit the form directly once
          setTimeout(() => {
            const failed = loginFailed();
            if (location.pathname.startsWith('/login/') && document.contains(cur.form) && !failed) {
              log('still on the login page after the click, submitting the form directly');
              try { if (cur.form.requestSubmit) cur.form.requestSubmit(); else cur.form.submit(); } catch (e) { log('direct submit failed:', e); }
            }
          }, 6000);
        } else if (tries >= 60) {
          clearInterval(filler);
          log('could not fill the fields after', tries, 'checks');
          addBanner({ icon: '⚠️', title: 'Couldn’t fill in your login', text: 'Try reloading the page.' });
        }
      }, 150);
    }
  }

  /* =====================================================
     MSA NOTIFIER: announcements + bell alerts as pop-ups on ANY website
  ===================================================== */
  function initNotifier() {
    // ---------- SETTINGS ----------
    const CONFIG = {
      checkEveryMinutes: 5,
      remindHoursBefore: [72, 24, 3],   // deadline reminders: 3 days, 1 day and 3 hours before
      importantWords: ['assignment', 'deadline', 'due', 'overdue', 'quiz', 'submission', 'exam', 'examination', 'midterm', 'project'],
      toastMaxChars: 700,     // how much text the on-page pop-up shows
      systemMaxChars: 250     // how much text the system notification shows
    };
    // ------------------------------

    const BASE = 'https://e-learning.msa.edu.eg';
    const ON_ELEARNING = location.hostname === 'e-learning.msa.edu.eg';
    const ON_MOODLE = !!isMoodle();

    const COURSES_KEY = 'msa_courses';
    const SEEN_KEY = 'msa_seen';
    const BELL_KEY = 'msa_bell_seen';
    const TOAST_KEY = 'msa_toast';
    const LOCK_KEY = 'msa_lock';
    const LAST_KEY = 'msa_last_check';
    const WARN_KEY = 'msa_login_warn';
    const LOGIN_TRY_KEY = 'msa_bg_login';
    const DISCOVER_KEY = 'msa_discovered_2';
    const FORUMS_KEY = 'msa_forums';
    const DEADLINES_KEY = 'msa_deadlines';
    const REMINDED_KEY = 'msa_reminded';
    const RECENT_KEY = 'msa_recent_toasts';
    const DISMISS_KEY = 'msa_dismissed';
    const PHONE_KEY = 'msa_phone_topic';     // ntfy channel name; empty = phone alerts are off (default)
    const QUEUE_KEY = 'msa_phone_queue';     // deadline reminders already handed to ntfy, to be delivered later
    const TOAST_MS = 60000;                  // replies to menu commands
    const STAY_KEY = 'msa_popup_minutes';    // how long notifications stay on screen, set from the menu; 0 = until you close them
    const STAY_DEFAULT = 5;
    const TAB_ID = Math.random().toString(36).slice(2);

    const load = (k, d) => { try { const v = JSON.parse(GM_getValue(k, 'null')); return v === null || v === undefined ? d : v; } catch (e) { return d; } };
    const save = (k, v) => GM_setValue(k, JSON.stringify(v));
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // whole words only (plus plurals), so "example" is not an exam; digits and _ may touch the word ("Quiz1")
    const IMPORTANT_RE = new RegExp(`(?<![a-z])(?:${CONFIG.importantWords.join('|')})(?:s|zes)?(?![a-z])`, 'i');
    const isImportant = (t) => IMPORTANT_RE.test(t);

    function htmlToText(html) {
      const s = (html || '').replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n');
      const t = new DOMParser().parseFromString(s, 'text/html').body.textContent || '';
      return t.split('\n').map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean).join('\n');
    }

    // ---------- Network (works from any website) ----------
    function request(url, opts = {}) {
      return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: opts.method || 'GET',
          url: url,
          headers: opts.headers || {},
          data: opts.body,
          timeout: 30000,
          onload: resolve,
          onerror: () => reject(new Error('network error')),
          ontimeout: () => reject(new Error('timeout'))
        });
      });
    }

    async function fetchDoc(url) {
      const r = await request(url);
      if (/\/login\//.test(r.finalUrl || '')) throw new Error('NOT_LOGGED_IN');
      if (r.status >= 400) throw new Error('HTTP ' + r.status);        // an error page must never count as "no posts"
      return new DOMParser().parseFromString(r.responseText, 'text/html');
    }

    // ---------- Silent background login (uses the login saved by the auto login) ----------
    async function backgroundLogin() {
      const user = GM_getValue(USER_KEY, '');
      const pass = GM_getValue(PASS_KEY, '');
      if (!user || !pass || GM_getValue(PAUSE_KEY, false)) return false;

      const last = load(LOGIN_TRY_KEY, { t: 0, fails: 0 });
      if (Date.now() - last.t < 60000) return false;                              // never hammer the server
      if (last.fails >= 2 && Date.now() - last.t < 6 * 3600 * 1000) return false; // wrong password? stop for a while
      save(LOGIN_TRY_KEY, { t: Date.now(), fails: last.fails });

      try {
        const page = await request(`${BASE}/login/index.php`);
        if (!/\/login\//.test(page.finalUrl || '')) { save(LOGIN_TRY_KEY, { t: Date.now(), fails: 0 }); return true; }
        const doc = new DOMParser().parseFromString(page.responseText, 'text/html');
        const pw = doc.querySelector('input[type="password"]');
        const form = pw && pw.closest('form');
        if (!form) return false;
        const u = form.querySelector('#username, input[name="username"], #login_form__username') ||
                  form.querySelector('input[type="text"], input[type="email"]');

        const data = new URLSearchParams();
        form.querySelectorAll('input[type="hidden"]').forEach((i) => { if (i.name) data.set(i.name, i.value); });
        data.set((u && u.name) || 'username', user);
        data.set(pw.name || 'password', pass);
        const action = new URL(form.getAttribute('action') || '/login/index.php', `${BASE}/login/index.php`).href;

        const r = await request(action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: data.toString()
        });
        const ok = !/\/login\//.test(r.finalUrl || '') && !/loginerrormessage/.test(r.responseText || '');
        save(LOGIN_TRY_KEY, { t: Date.now(), fails: ok ? 0 : last.fails + 1 });
        console.log('[MSA notifier] Background login', ok ? 'worked' : 'failed');
        return ok;
      } catch (e) {
        console.warn('[MSA notifier] Background login error:', e);
        return false;
      }
    }

    // run fn; if the session turned out to be expired, log in silently and run it once more
    async function authed(fn) {
      try { return await fn(); } catch (e) {
        if (e.message !== 'NOT_LOGGED_IN') throw e;
        if (!(await backgroundLogin())) throw e;
        return await fn();
      }
    }

    // ---------- Pop-up UI: same look as the deadline panel, on whatever site you are on ----------
    // Lives in a shadow root so no website's CSS can change it.
    const TOAST_CSS = `
      :host { all: initial; }
      .box { ${LIGHT} display: flex; flex-direction: column; gap: 10px; width: 370px; max-width: calc(100vw - 36px); font: 15px/1.5 ${FONT}; direction: ltr;
        max-height: calc(100vh - 110px); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: thin; padding: 26px; margin: -26px; pointer-events: none; }
      .box.dark { ${DARK} color-scheme: dark; }
      .toast {
        position: relative; display: flex; gap: 12px; padding: 13px 46px 14px 16px; border: 1px solid var(--cp-line); border-radius: 14px;
        background: var(--cp-card); color: var(--cp-ink); cursor: pointer; box-shadow: 0 10px 26px rgba(var(--cp-shadow), .35); animation: pop .3s ease both, wait var(--wait, 60s) linear; flex: none; pointer-events: auto;
      }
      .toast { transition: box-shadow .25s ease; } .toast:hover { border-color: var(--cp-brand); box-shadow: var(--cp-lift); animation-play-state: running, paused; }
      .toast.out { animation: out .25s ease forwards; }
      .left { flex: none; width: 62px; color: var(--cp-near); font: 600 1.18rem/1.25 ${NUM}; }
      .left small { display: block; font: 400 .76rem/1.2 ${FONT}; }
      .imp .left { color: var(--cp-hot); }
      .mid { min-width: 0; flex: 1; }
      .h { font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }
      .sub { font-size: .84rem; color: var(--cp-soft); }
      .tag { display: inline-block; margin-top: 5px; padding: 1px 8px; border-radius: 6px; background: var(--cp-hot-bg); color: var(--cp-on-hot); font-size: .78rem; font-weight: 700; }
      .p { margin-top: 4px; font-size: .87rem; white-space: pre-wrap; unicode-bidi: plaintext; max-height: 200px; overflow: auto; overflow-wrap: anywhere; }
      .x { position: absolute; top: 7px; right: 7px; display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 9px; background: none; color: inherit; cursor: pointer; }
      .x { transition: scale .2s ease, box-shadow .2s ease; } .x:hover { background: var(--cp-raise); scale: 1.08; box-shadow: var(--cp-pop); }
      .x svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
      :focus-visible { outline: 2px solid var(--cp-brand); outline-offset: -2px; }
      @keyframes pop  { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
      @keyframes out  { to { opacity: 0; transform: translateX(40px); } }
      @keyframes wait { to { --cp-waited: 1; } }
      @media (prefers-reduced-motion: reduce) { .toast { animation-name: none, wait; } }
    `;
    let toastBox = null;
    function getToastBox() {
      const dark = ON_ELEARNING ? isDarkSite() : GM_getValue(DARK_KEY, true);
      if (toastBox && toastBox.isConnected) { toastBox.classList.toggle('dark', dark); return toastBox; }
      if (!document.documentElement) return null;
      const host = document.createElement('div');
      host.id = 'msa-toast-host';
      // on the e-learning site, sit above the theme / zoom buttons
      host.style.cssText = `position:fixed;right:18px;bottom:${ON_MOODLE ? 78 : 20}px;z-index:2147483647;`;
      const sr = host.attachShadow({ mode: 'closed' });
      const st = document.createElement('style');
      st.textContent = TOAST_CSS;
      toastBox = document.createElement('div');
      toastBox.className = 'box' + (dark ? ' dark' : '');
      sr.append(st, toastBox);
      document.documentElement.appendChild(host);
      return toastBox;
    }

    const shown = new Map();      // toast id -> function that closes it in this tab
    function showToast(heading, text, href, o = {}) {
      if (o.id && shown.has(o.id)) return;
      const box = getToastBox();
      if (!box) return;
      const isDeadline = o.level !== undefined && o.level !== null;
      const important = isDeadline ? o.level === 'urgent' : isImportant(heading + ' ' + text);

      // "New announcement – Course name" -> title + course on its own line; a deadline brings its own { left, name, sub }
      const split = heading.split(/\s[–-]\s(.+)/);
      const card = o.card || { name: split[0], sub: split[1] || '', text };
      const div = (cls, txt) => { const n = document.createElement('div'); n.className = cls; if (txt) { n.textContent = txt; n.dir = 'auto'; } return n; };

      const t = div('toast' + (important ? ' imp' : ''));
      t.setAttribute('role', 'status');
      if (card.left) {
        const l = div('left', card.left), small = document.createElement('small');
        small.textContent = 'left';
        l.append(small);
        t.append(l);
      }
      const mid = div('mid');
      mid.append(div('h', card.name));
      if (card.sub) mid.append(div('sub', card.sub));
      if (important && !isDeadline) mid.append(div('tag', 'Important'));
      if (card.text) mid.append(div('p', card.text.length > CONFIG.toastMaxChars ? card.text.slice(0, CONFIG.toastMaxChars) + '… (click to read all)' : card.text));
      const x = document.createElement('button');
      x.className = 'x'; x.type = 'button'; x.title = 'Close'; x.setAttribute('aria-label', 'Close');
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
      svg.setAttribute('viewBox', '0 0 24 24');
      path.setAttribute('d', 'M6 6l12 12M18 6L6 18');
      svg.append(path);
      x.append(svg);

      t.style.setProperty('--wait', (o.life || TOAST_MS) + 'ms');
      if (o.age) t.style.animationDelay = `0s, ${-o.age}ms`;
      const dismiss = () => { if (t.classList.contains('out')) return; t.classList.add('out'); setTimeout(() => t.remove(), 260); };
      const dismissEverywhere = () => {                                  // close it once, it closes in every tab
        dismiss();
        if (!o.id) return;
        save(RECENT_KEY, load(RECENT_KEY, []).filter((d) => d.id !== o.id));
        save(DISMISS_KEY, o.id);
      };
      if (o.id) shown.set(o.id, dismiss);
      x.onclick = (e) => { e.stopPropagation(); dismissEverywhere(); };
      t.onclick = () => { if (href) window.open(href, '_blank'); dismissEverywhere(); };
      t.addEventListener('animationend', (e) => { if (e.animationName === 'wait') dismiss(); });      // its time is up (paused while you point at it)

      t.append(mid, x);
      box.appendChild(t);
      while (box.children.length > 5) box.firstElementChild.remove();    // keep the stack tidy
      box.scrollTop = box.scrollHeight;                                  // a tall stack scrolls; the newest stays in view
    }

    // Every open tab shows the pop-up when one is broadcast
    const showStored = (d, age) => showToast(d.heading, d.text, d.href, { id: d.id, level: d.level, card: d.card, life: d.life, age });
    GM_addValueChangeListener(TOAST_KEY, (name, oldV, newV) => {
      try { showStored(JSON.parse(newV)); } catch (e) { /* ignore */ }
    });
    GM_addValueChangeListener(DISMISS_KEY, (name, oldV, newV) => {
      try { const close = shown.get(JSON.parse(newV)); if (close) close(); } catch (e) { /* ignore */ }
    });
    // theme switched on the e-learning site: pop-ups that are open follow it, in every tab
    GM_addValueChangeListener(DARK_KEY, (name, oldV, dark) => { if (toastBox) toastBox.classList.toggle('dark', dark !== false); });
    // you changed page while a pop-up was up: show it again here for the time it had left
    load(RECENT_KEY, []).forEach((d) => { const age = Date.now() - d.t; if (age >= 0 && age < (d.life || TOAST_MS) - 5000) showStored(d, age); });

    // ---------- Phone alerts (optional, off until you turn them on in the menu) ----------
    // Goes through the free ntfy app. Only the title, course, due time and link are sent, never the message itself.
    const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
    async function sendToPhone(title, message, href, urgent) {
      const topic = GM_getValue(PHONE_KEY, '');
      if (!topic) return false;
      const msg = { topic, title: clip(title, 150), message: clip(message, 400), priority: urgent ? 4 : 3, tags: [urgent ? 'fire' : 'mortar_board'] };
      if (href) msg.click = href;
      for (let i = 0; i < 2; i++) {
        if (i) await sleep(15000);                                      // one more try, in case the connection dropped
        try {
          const r = await request('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msg) });
          if (r.status >= 200 && r.status < 300) return true;
          console.warn('[MSA notifier] Phone alert refused: HTTP', r.status);
        } catch (e) { console.warn('[MSA notifier] Phone alert failed:', e); }
      }
      return false;
    }

    // ---------- Deadline reminders queued on ntfy, so they arrive even when this computer is off ----------
    // ntfy holds a message for up to 3 days and lets us replace or cancel it by its id. After every deadline check the
    // queue is matched to the list: new reminders are added, and those for submitted or moved work are cancelled.
    const QUEUE_AHEAD = 3 * 864e5 - 10 * 60000;   // a little under ntfy's limit, in case this computer's clock is off
    const QUEUE_MIN = 60000;                      // closer than this, the normal reminder sends it
    const queueId = (d, h) => `d${d.id}-${Math.round(d.ts / 1000)}-${h}`.replace(/[^-\w]/g, '').slice(0, 64);
    const getQueue = () => load(QUEUE_KEY, {});
    const isQueued = (r) => !!getQueue()[queueId(r.d, r.step)];
    // change one entry on a fresh copy, so two tabs do not overwrite each other
    const setQueued = (id, entry) => { const q = getQueue(); if (entry) q[id] = entry; else delete q[id]; save(QUEUE_KEY, q); };
    const activityOf = (href) => { try { const q = new URL(href, BASE).searchParams; return q.get('cmid') || q.get('id') || ''; } catch { return ''; } };

    async function cancelQueued(topic, id) {
      try {
        const r = await request(`https://ntfy.sh/${topic}/${id}`, { method: 'DELETE' });
        return r.status >= 200 && r.status < 300;
      } catch { return false; }
    }

    // phone alerts are being turned off: cancel everything still waiting. Gives back how many could not be cancelled.
    async function emptyQueue(topic) {
      const waiting = Object.entries(getQueue()).filter(([, e]) => e.at > Date.now()).map(([id]) => id);
      GM_deleteValue(QUEUE_KEY);
      if (!topic) return 0;
      const done = await Promise.all(waiting.map((id) => cancelQueued(topic, id)));
      return done.filter((ok) => !ok).length;
    }

    let syncing = false;
    async function syncQueue() {
      const topic = GM_getValue(PHONE_KEY, '');
      if (!topic || syncing) return;
      syncing = true;
      try {
        const now = Date.now();
        const wanted = {};            // reminders to have on ntfy
        const valid = new Set();      // every reminder that still belongs to a deadline, including one about to go out
        load(DEADLINES_KEY, { list: [] }).list.forEach((d) => CONFIG.remindHoursBefore.forEach((h) => {
          const at = d.ts - h * 3600e3;
          valid.add(queueId(d, h));
          if (at < now + QUEUE_MIN || at > now + QUEUE_AHEAD) return;
          const msg = {
            title: clip(`Due in ${timeLeft(h * 3600e3)}${d.subject ? ' – ' + d.subject : ''}`, 150),
            message: clip(`${d.name}\n${whenText(d.ts)}`, 400),
            click: d.href || BASE + '/my/', priority: h <= 3 ? 4 : 3, tags: [h <= 3 ? 'fire' : 'mortar_board']
          };
          wanted[queueId(d, h)] = { at, msg };
        }));
        // cancel first: a reminder for work you have handed in is worse than a late one
        for (const [id, e] of Object.entries(getQueue())) {
          if (e.at <= now) { if (e.at < now - 4 * 864e5) setQueued(id, null); continue; }   // delivered: kept for a while, so it is not sent twice
          if (valid.has(id)) continue;
          if (!(await cancelQueued(topic, id))) return;                                     // no connection: the next check tries again
          setQueued(id, null);
        }
        for (const [id, { at, msg }] of Object.entries(wanted).sort((a, b) => a[1].at - b[1].at).slice(0, 40)) {
          const sig = JSON.stringify(msg);
          const old = getQueue()[id];
          if (old && old.sig === sig) continue;
          const r = await request('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic, ...msg, sequence_id: id, delay: String(Math.round(at / 1000)) }) });
          if (r.status < 200 || r.status >= 300) { console.warn('[MSA notifier] Reminder not queued: HTTP', r.status); return; }
          if (GM_getValue(PHONE_KEY, '') !== topic) { cancelQueued(topic, id); return; }     // turned off in the meantime
          setQueued(id, { at, sig, cm: activityOf(msg.click) });
        }
      } catch (e) {
        console.warn('[MSA notifier] Could not update the queued reminders:', e);
      } finally {
        syncing = false;
      }
    }

    // You are on an activity that has a reminder waiting. If you have just submitted it, cancel now: you may close the computer next.
    async function recheckThisActivity() {
      const cm = ON_ELEARNING && GM_getValue(PHONE_KEY, '') && activityOf(location.href);
      if (!cm || !/^\/mod\//.test(location.pathname)) return;
      if (!Object.values(getQueue()).some((e) => e.cm === cm && e.at > Date.now())) return;
      try { await checkDeadlines(await getSession()); } catch { return; }
      await syncQueue();
    }

    const leftText = (n) => (n ? `\n\n${n === 1 ? '1 queued reminder' : n + ' queued reminders'} could not be cancelled and may still arrive. ` +
      'To stop them, remove the channel in the ntfy app.' : '');

    function registerPhoneMenu() {
      const showName = (topic) => prompt('Phone alerts are on.\n\nIn the ntfy app on your phone, tap + and add this channel name. ' +
        'Keep it private: anyone who has it can read your alerts.', topic);
      const test = async () => {
        if (!GM_getValue(PHONE_KEY, '')) { alert('Phone alerts are off. Use "Phone alerts: turn on / show channel name" first.'); return; }
        const ok = await sendToPhone('MSA phone alerts work', 'New announcements and close deadlines will show up here.', BASE + '/my/');
        showToast('MSA phone alerts', ok
          ? 'Test sent. If your phone stays quiet, check that the channel name in the ntfy app is exactly the same.'
          : 'The test could not be sent. Check your connection, and allow ntfy.sh if your userscript manager asks.');
      };
      GM_registerMenuCommand('Phone alerts: turn on / show channel name', () => {
        let topic = GM_getValue(PHONE_KEY, '');
        if (!topic) {
          if (!confirm('Turn on phone alerts?\n\nThe title, course, due time and link of new alerts will be sent through ntfy.sh, a free notification ' +
            'service that is not part of MSA. Your login and the message text are never sent.\n\nDeadline reminders are queued there up to 3 days ahead, so they arrive even when this computer is off. ' +
            'Announcements and bell alerts are sent only while this browser is open.')) return;
          topic = 'msa-' + [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
          GM_deleteValue(QUEUE_KEY);
          GM_setValue(PHONE_KEY, topic);
          syncQueue();
        }
        showName(topic);
      });
      GM_registerMenuCommand('Phone alerts: send a test', test);
      GM_registerMenuCommand('Phone alerts: turn off', async () => {
        const topic = GM_getValue(PHONE_KEY, '');
        GM_deleteValue(PHONE_KEY);
        const left = await emptyQueue(topic);
        alert('Phone alerts are off. If you turn them on again, you will get a new channel name.' + leftText(left));
      });
    }

    // "Until you close them" ends after a week. Reminders and login notes go out of date, so they never stay longer than an hour.
    const stayMinutes = () => { const m = Number(GM_getValue(STAY_KEY, STAY_DEFAULT)); return m >= 0 ? m : STAY_DEFAULT; };
    const stayTime = (datesQuickly) => Math.min((stayMinutes() || 7 * 1440) * 60000, datesQuickly ? 3600e3 : Infinity);

    // phone = the short text for the phone; without it, nothing is sent there
    // card = { left, name, sub }: how a single deadline is laid out in the pop-up; { name, text, brief } for a note that goes out of date
    function notify(heading, text, href, level, phone, card) {
      if (phone) sendToPhone(heading, phone, href, level === 'urgent' || (!level && isImportant(heading + ' ' + text)));
      GM_notification({
        title: (level === 'urgent' ? '🔥 ' : level ? '⏰ ' : isImportant(heading + ' ' + text) ? '⚠️ ' : '') + heading,
        text: text.slice(0, CONFIG.systemMaxChars),
        timeout: 20000,
        onclick: () => { if (href) window.open(href, '_blank'); }
      });
      const d = { id: Date.now() + '-' + Math.random(), t: Date.now(), heading, text, href, level, card, life: stayTime(level || (card && card.brief)) };
      save(RECENT_KEY, [...load(RECENT_KEY, []).filter((o) => Date.now() - o.t < (o.life || TOAST_MS)), d].slice(-5));
      save(TOAST_KEY, d);
      showStored(d);                         // this tab (ignored if the listener already showed it)
    }

    function warnLogin(force) {
      if (GM_getValue(PAUSE_KEY, false)) {   // you logged out on purpose, so do not nag
        if (force) showToast('MSA e-learning', 'Notifications are paused because you logged out. Log in again to turn them back on.', BASE + '/');
        return;
      }
      const last = load(WARN_KEY, 0);
      if (force || Date.now() - last > 6 * 3600 * 1000) {
        save(WARN_KEY, Date.now());
        const saved = GM_getValue(USER_KEY, '') && GM_getValue(PASS_KEY, '');
        const text = saved
          ? 'You are logged out and the silent login did not work. Open the site once so I can log in again.'
          : 'You are logged out. Open the site and log in so I can keep checking. Save your login there to have this done for you.';
        notify('MSA e-learning', text, BASE + '/', undefined, '', { name: 'MSA e-learning', text, brief: true });
      }
    }

    // ---------- Courses ----------
    // learns the course list from links on the page (when you visit the site)
    function collectCourses() {
      const courses = load(COURSES_KEY, {});
      document.querySelectorAll('a[href*="/course/view.php?id="]').forEach((a) => {
        const id = new URL(a.href).searchParams.get('id');
        const name = a.textContent.trim().replace(/\s+/g, ' ');
        if (id && (name.length > 3 || !courses[id])) courses[id] = name.length > 3 ? name : (courses[id] || 'Course ' + id);
      });
      save(COURSES_KEY, courses);
      return courses;
    }

    // asks Moodle for your enrolled courses, so you never have to visit "My courses" first
    async function discoverCourses(session) {
      const courses = load(COURSES_KEY, {});
      const fresh = Date.now() - load(DISCOVER_KEY, 0) < 12 * 3600 * 1000;
      if (fresh && Object.keys(courses).length) return;
      try {
        const method = 'core_course_get_enrolled_courses_by_timeline_classification';
        const res = await request(`${BASE}/lib/ajax/service.php?sesskey=${encodeURIComponent(session.sesskey)}&info=${method}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify([{ index: 0, methodname: method,
            args: { offset: 0, limit: 0, classification: 'all', sort: 'fullname', customfieldname: '', customfieldvalue: '' } }])
        });
        const json = JSON.parse(res.responseText);
        if (!json[0] || json[0].error || !json[0].data) throw new Error('the course list was refused');
        const list = (json[0].data.courses || []).filter(isCurrent);
        if (list.length) Object.keys(courses).forEach((id) => delete courses[id]);   // drop courses from past semesters
        list.forEach((c) => { if (c.id) courses[c.id] = String(c.fullname || c.shortname || 'Course ' + c.id).replace(/\s+/g, ' ').trim(); });
        save(COURSES_KEY, courses);
        save(DISCOVER_KEY, Date.now());
        console.log('[MSA notifier] Course list updated:', list.length, 'courses');
      } catch (e) {
        console.warn('[MSA notifier] Could not fetch the course list:', e);
      }
    }

    // ---------- Part 1: course announcements ----------
    const ANNOUNCE_RE = /announce|news|إعلان|اعلان/i;

    async function findAnnouncementsUrl(courseId) {
      const find = (doc, url) => {
        const m = [...doc.querySelectorAll('a[href*="/mod/forum/view.php"]')].find((a) => ANNOUNCE_RE.test(a.textContent));
        return m ? new URL(m.getAttribute('href'), url).href : null;
      };
      const url = `${BASE}/course/view.php?id=${courseId}`;
      const found = find(await fetchDoc(url), url);
      if (found) return found;
      const idx = `${BASE}/mod/forum/index.php?id=${courseId}`;    // fallback: the course's forum list
      return find(await fetchDoc(idx), idx);
    }

    async function announcementsUrl(courseId, stats) {
      const c = stats.forumCache[courseId];
      if (c && Date.now() - c.t < 24 * 3600 * 1000) return c.url;
      const url = await findAnnouncementsUrl(courseId);
      stats.forumCache[courseId] = { url, t: Date.now() };
      save(FORUMS_KEY, stats.forumCache);
      return url;
    }

    function getDiscussions(doc, baseUrl) {
      const items = new Map();
      doc.querySelectorAll('a[href*="/mod/forum/discuss.php"]').forEach((a) => {
        const u = new URL(a.getAttribute('href'), baseUrl);
        const id = u.searchParams.get('d');
        const title = a.textContent.trim().replace(/\s+/g, ' ');
        if (!id) return;
        if (!items.has(id) || (!items.get(id).title && title)) {
          items.set(id, { title, href: `${u.origin}${u.pathname}?d=${id}` });
        }
      });
      return items;
    }

    async function getAnnouncementText(href) {
      try {
        const doc = await fetchDoc(href);
        const el = doc.querySelector('.post-content-container') ||
                   doc.querySelector('.forumpost .posting') ||
                   doc.querySelector('.posting');
        return el ? htmlToText(el.innerHTML) : '';
      } catch (e) {
        if (e.message === 'NOT_LOGGED_IN') throw e;
        return '';
      }
    }

    async function checkAnnouncements(stats) {
      const courses = load(COURSES_KEY, {});
      const seen = load(SEEN_KEY, {});
      stats.courses = Object.keys(courses).length;
      for (const [id, name] of Object.entries(courses)) {
        try {
          const forumUrl = await announcementsUrl(id, stats);
          if (!forumUrl) { console.log('[MSA notifier] No announcements forum found for', name); continue; }
          stats.forums++;
          const items = getDiscussions(await fetchDoc(forumUrl), forumUrl);
          stats.posts += items.size;
          const firstTime = !seen[forumUrl];
          if (firstTime) stats.baseline++;
          const known = new Set(seen[forumUrl] || []);
          const freshIds = [...items.keys()].filter((d) => !known.has(d) && !stats.bellPosts.has(d));
          const many = !firstTime && freshIds.length > 3;
          if (many) {
            notify('New announcements – ' + name, `${freshIds.length} new posts\n` +
              freshIds.slice(0, 5).map((d) => '• ' + (items.get(d).title || 'Announcement')).join('\n'), forumUrl, undefined, `${freshIds.length} new posts`);
            stats.newAnn += freshIds.length;
          }
          for (const [did, item] of items) {
            if (known.has(did)) continue;
            if (!firstTime && !many && !stats.bellPosts.has(did)) {
              const body = await getAnnouncementText(item.href);
              const title = item.title || 'New announcement';
              notify('New announcement – ' + name, body ? `${title}\n${body}` : title + '\n(click to open)', item.href, undefined, title);
              stats.newAnn++;
            }
            known.add(did);
          }
          seen[forumUrl] = [...known];
          save(SEEN_KEY, seen);
        } catch (e) {
          if (e.message === 'NOT_LOGGED_IN') throw e;
          delete stats.forumCache[id];
          save(FORUMS_KEY, stats.forumCache);
          console.warn('[MSA notifier] Announcement check failed for course', id, e);
        }
      }
    }

    // ---------- Part 2: bell notifications ----------
    async function getSession() {
      const r = await request(`${BASE}/my/`);
      if (/\/login\//.test(r.finalUrl || '')) throw new Error('NOT_LOGGED_IN');
      if (r.status >= 400) throw new Error('The e-learning site is not responding (HTTP ' + r.status + ').');
      const html = r.responseText;
      const sesskey = (html.match(/"sesskey":"([^"]+)"/) || [])[1];
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const el = doc.querySelector('#nav-notification-popover-container[data-userid]') || doc.querySelector('[data-userid]');
      return { sesskey, userid: el && el.getAttribute('data-userid') };
    }

    async function checkBell(session, stats) {
      const { sesskey, userid } = session;
      if (!sesskey || !userid) {
        console.warn('[MSA notifier] Could not read session info for bell notifications', { sesskey: !!sesskey, userid });
        stats.problem = 'Could not read your session info from the e-learning site.';
        return;
      }
      const method = 'message_popup_get_popup_notifications';
      const res = await request(`${BASE}/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([{ index: 0, methodname: method, args: { useridto: Number(userid), newestfirst: 1, limit: 20, offset: 0 } }])
      });
      const json = JSON.parse(res.responseText);
      if (!json[0] || json[0].error) {
        console.warn('[MSA notifier] Bell request failed:', json[0] && json[0].exception);
        stats.problem = 'The bell request was rejected by the site.';
        return;
      }
      const list = json[0].data.notifications || [];
      const unread = json[0].data.unreadcount || 0;
      const allUrl = `${BASE}/message/output/popup/notifications.php`;

      const seen = load(BELL_KEY, null);
      if (!seen) {
        save(BELL_KEY, list.map((n) => n.id));
        stats.bellBaseline = true;
        if (unread > 0) notify('MSA e-learning', `You have ${unread} unread notification${unread > 1 ? 's' : ''}`, allUrl);
        return;
      }

      const seenSet = new Set(seen);
      // the bell also reports announcements: do not show the same post twice
      const postId = (n) => (String(n.contexturl || '').match(/discuss\.php\?(?:.*&)?d=(\d+)/) || [])[1];
      const shownPosts = new Set([].concat(...Object.values(load(SEEN_KEY, {}))));
      const unseen = list.filter((n) => !seenSet.has(n.id));
      const fresh = unseen.filter((n) => !shownPosts.has(postId(n))).reverse();
      fresh.forEach((n) => { if (postId(n)) stats.bellPosts.add(postId(n)); });
      stats.newBell += fresh.length;
      if (fresh.length > 3) {
        notify('MSA e-learning', `${fresh.length} new notifications`, allUrl, undefined, `${fresh.length} new notifications`);
      } else {
        fresh.forEach((n) => {
          const subject = htmlToText(n.subject || n.shortenedsubject);
          const body = htmlToText(n.fullmessagehtml || n.text || n.fullmessage || n.smallmessage);
          const text = body && body !== subject ? `${subject}\n${body}` : subject;
          notify('MSA alert', text, n.contexturl || allUrl, undefined, subject || 'New alert');
        });
      }
      unseen.forEach((n) => seenSet.add(n.id));
      save(BELL_KEY, [...seenSet].slice(-300));
    }

    // ---------- Part 3: deadline reminders ----------
    async function checkDeadlines(session, stats) {
      if (!session.sesskey) throw new Error('no session key');
      const res = await request(BASE + ajaxPath(session.sesskey, DEADLINE_METHOD), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: deadlineBody()
      });
      const list = parseDeadlines(JSON.parse(res.responseText));
      save(DEADLINES_KEY, { t: Date.now(), list });
      if (stats) stats.deadlines = list.filter((d) => d.ts > Date.now()).length;
    }

    // which reminders should go out now? Only the closest step counts, so you never get the 3-day and 1-day one together
    function dueReminders() {
      const now = Date.now();
      const sent = load(REMINDED_KEY, {});
      const steps = [...CONFIG.remindHoursBefore].sort((a, b) => a - b);
      return load(DEADLINES_KEY, { list: [] }).list
        .filter((d) => d.ts > now)
        .map((d) => ({ d, key: d.id + ':' + d.ts, step: steps.find((h) => d.ts - now <= h * 3600e3) }))
        .filter((r) => r.step !== undefined && !(sent[r.key] <= r.step));
    }

    const timeLeft = (ms) => {
      const m = Math.max(1, Math.round(ms / 60000));
      if (m < 60) return m + ' min';
      const h = Math.round(m / 60);
      if (h < 48) return h + (h === 1 ? ' hour' : ' hours');
      const rest = h % 24;
      return Math.floor(h / 24) + ' days' + (rest ? ` ${rest}${rest === 1 ? ' hour' : ' hours'}` : '');
    };
    const shortLeft = (ms) => { const h = Math.round(ms / 36e5); return h < 1 ? Math.max(1, Math.round(ms / 6e4)) + ' min' : h < 48 ? h + 'h' : Math.floor(h / 24) + 'd' + (h % 24 ? ` ${h % 24}h` : ''); };
    const whenText = (ts) => new Date(ts).toLocaleString([], { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

    let reminding = false;
    async function remind() {
      if (reminding || GM_getValue(PAUSE_KEY, false) || !dueReminders().length) return;
      reminding = true;
      try {
        // look once more first, so nothing you have just submitted is announced
        if (Date.now() - load(DEADLINES_KEY, { t: 0 }).t > 60000) {
          try { await checkDeadlines(await authed(getSession)); } catch (e) { console.warn('[MSA notifier] Using the saved deadline list:', e); }
        }
        const due = dueReminders();
        if (!due.length) return;
        const sent = load(REMINDED_KEY, {});
        due.forEach((r) => { sent[r.key] = r.step; });
        Object.keys(sent).forEach((k) => { if (Number(k.split(':')[1]) < Date.now() - 864e5) delete sent[k]; });
        save(REMINDED_KEY, sent);
        const level = (list) => (list.some((r) => r.d.ts - Date.now() <= 3 * 3600e3) ? 'urgent' : 'normal');
        if (due.length > 3) {
          const lines = (list) => list.map((r) => `• ${r.d.name} – ${timeLeft(r.d.ts - Date.now())} left`).join('\n');
          notify(`${due.length} deadlines coming up`, lines(due), BASE + '/my/', level(due), lines(due.filter((r) => !isQueued(r))));
        } else {
          due.forEach((r) => notify(`Due in ${timeLeft(r.d.ts - Date.now())}${r.d.subject ? ' – ' + r.d.subject : ''}`,
            `${r.d.name}\n${whenText(r.d.ts)}`, r.d.href || BASE + '/my/', level([r]), isQueued(r) ? '' : `${r.d.name}\n${whenText(r.d.ts)}`,
            { left: shortLeft(r.d.ts - Date.now()), name: r.d.name, sub: [r.d.subject, whenText(r.d.ts)].filter(Boolean).join(', ') }));
        }
      } finally {
        reminding = false;
      }
    }

    // ---------- Running: only ONE open tab does the checking ----------
    let running = false;
    async function checkAll(manual) {
      if (GM_getValue(PAUSE_KEY, false)) { warnLogin(manual); return; }
      if (running) { if (manual) showToast('MSA checker', 'A check is already running…'); return; }
      running = true;
      save(LAST_KEY, Date.now());
      const stats = { courses: 0, forums: 0, posts: 0, baseline: 0, newAnn: 0, newBell: 0, bellBaseline: false, problem: '',
        deadlines: null, bellPosts: new Set(), forumCache: load(FORUMS_KEY, {}) };
      try {
        const session = await authed(getSession);
        // deadlines first; if one part fails, the others still run
        try { await checkDeadlines(session, stats); } catch (e) { console.warn('[MSA notifier] Deadline check failed:', e); }
        await remind();
        if (stats.deadlines !== null) await syncQueue();
        await discoverCourses(session);
        try { await checkBell(session, stats); } catch (e) { console.warn('[MSA notifier] Bell check failed:', e); stats.problem = 'The alerts could not be read.'; }
        await authed(() => checkAnnouncements(stats));
        const msg = (stats.problem ? stats.problem + '\n' : '') +
          (stats.deadlines === null ? 'Deadlines could not be read.\n' : `Upcoming deadlines: ${stats.deadlines}.\n`) +
          `Checked ${stats.courses} courses and ${stats.forums} announcement forums (${stats.posts} posts seen).\n` +
          `New announcements: ${stats.newAnn}. New alerts: ${stats.newBell}.` +
          (stats.baseline || stats.bellBaseline
            ? '\nFirst run: existing items were saved as the starting point, so only things posted from now on will notify.'
            : '');
        console.log('[MSA notifier] Check finished at', new Date().toLocaleTimeString(), stats);
        if (manual) showToast('MSA checker', msg);
      } catch (e) {
        if (e.message === 'NOT_LOGGED_IN') warnLogin(manual);
        else {
          console.warn('[MSA notifier] Check failed:', e);
          if (manual) showToast('MSA checker – error', String((e && e.message) || e));
        }
      } finally {
        running = false;
      }
    }

    function claimLeader() {
      const now = Date.now();
      const l = load(LOCK_KEY, null);
      if (!l || l.id === TAB_ID || now - l.t > 70000) {
        save(LOCK_KEY, { id: TAB_ID, t: now });
        return true;
      }
      return false;
    }

    async function tick() {
      if (!claimLeader()) return;
      await sleep(500);
      const l = load(LOCK_KEY, null);
      if (!l || l.id !== TAB_ID) return;
      save(LOCK_KEY, { id: TAB_ID, t: Date.now() });
      if (Date.now() - load(LAST_KEY, 0) >= CONFIG.checkEveryMinutes * 60000 - 5000) checkAll(false);
      else remind();
    }

    window.addEventListener('pagehide', () => {
      const l = load(LOCK_KEY, null);
      if (l && l.id === TAB_ID) save(LOCK_KEY, null);
    });

    GM_registerMenuCommand('Check now (shows a result pop-up)', () => checkAll(true));
    GM_registerMenuCommand('Show my upcoming deadlines', async () => {
      try { await checkDeadlines(await authed(getSession)); } catch (e) {
        if (e.message === 'NOT_LOGGED_IN') { warnLogin(true); return; }
        showToast('MSA checker', 'Could not reach the site, so this is the last list I have.');
      }
      const list = load(DEADLINES_KEY, { list: [] }).list.filter((d) => d.ts > Date.now()).slice(0, 8);
      showToast('Upcoming deadlines', list.length
        ? list.map((d) => `• ${d.name} – ${timeLeft(d.ts - Date.now())} left${d.subject ? '\n   ' + d.subject : ''}`).join('\n')
        : 'Nothing due. You’re all caught up.', BASE + '/my/', { level: 'normal' });
    });
    GM_registerMenuCommand('Send test notification', () =>
      notify('New announcement – Engineering Physics II', 'Test: assignment due soon\nThis is where the message text will appear.', BASE));
    GM_registerMenuCommand('Pop-ups: how long they stay', () => {
      const answer = prompt('How many minutes should pop-ups stay on screen?\n\nType 0 to keep them until you close them. ' +
        'Deadline reminders stay for an hour at most, because their time left goes out of date.', stayMinutes());
      if (answer === null) return;
      const m = Number(answer.trim().replace(',', '.'));
      if (!answer.trim() || !(m === 0 || (m >= 0.5 && m <= 1440))) { alert('Please type 0, or a number of minutes from 0.5 to 1440. Nothing was changed.'); return; }
      GM_setValue(STAY_KEY, m);
      showToast('Pop-ups', m ? `New pop-ups will stay for ${m} ${m === 1 ? 'minute' : 'minutes'}.` : 'New pop-ups will stay until you close them.');
    });
    registerPhoneMenu();
    GM_registerMenuCommand('Reset (forget everything)', async () => {
      if (!confirm('Reset the script?\n\nThis removes your saved login, turns off phone alerts and forgets which notifications you have seen. Your courses and work on e-learning are not touched.')) return;
      save(SEEN_KEY, {});
      save(COURSES_KEY, {});
      save(BELL_KEY, null);
      save(LAST_KEY, 0);
      save(DISCOVER_KEY, 0);
      save(FORUMS_KEY, {});
      save(DEADLINES_KEY, { t: 0, list: [] });
      save(REMINDED_KEY, {});
      save(LOGIN_TRY_KEY, { t: 0, fails: 0 });
      const topic = GM_getValue(PHONE_KEY, '');
      [USER_KEY, PASS_KEY, PENDING_KEY, NO_SAVE_KEY, PHONE_KEY].forEach((k) => GM_deleteValue(k));
      const left = await emptyQueue(topic);
      alert('Reset done. Your saved login was removed and phone alerts are off. The next check will save what exists now as the starting point.' + leftText(left));
    });

    setTimeout(() => {
      if (ON_ELEARNING && !load(DISCOVER_KEY, 0)) collectCourses(); // only until Moodle gives us the real list
      tick();
    }, 8000);
    setInterval(tick, 30000);
    setTimeout(recheckThisActivity, 1000);
  }

  /* =====================================================
     START: each part is isolated, so one crashing can't stop the others
  ===================================================== */
  const safe = (name, fn) => { try { fn(); } catch (e) { console.error('[MSA]', name, 'crashed:', e); } };
  const onSite = location.hostname === 'e-learning.msa.edu.eg';

  // the theme is applied before the page is drawn, so there is no flash of the old colours
  if (onSite) safe('early theme', () => {
    const paint = () => paintTheme(isDarkSite());
    if (document.documentElement) { paint(); return; }
    // started before <html> exists: paint the moment it appears (this runs before the first paint)
    const mo = new MutationObserver(() => {
      if (!document.documentElement) return;
      mo.disconnect();
      paint();
    });
    mo.observe(document, { childList: true });
  });

  const start = () => {
    safe('loginmenu', registerLoginMenu);
    safe('autologin', () => { if (onSite) initAutoLogin(); });
    safe('makeover', () => {
      if (isMoodle()) initUI();
      else if (onSite) unpaintTheme();
    });
    safe('notifier', initNotifier);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
