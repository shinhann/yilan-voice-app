/**
 * 簡報達人評分系統 115學年度 - 郵件與電子證書中心 (js/views/admin-mail.js)
 * 整合：
 * 1. 寄件身分、公用別名與配額監控
 * 2. 三階段信件草稿、內文附圖與真實資料測試信
 * 3. Google 簡報電子證書範本設定 (學生/教師 x 簡報之星/學習之星)
 * 4. 批次寄送 (含防呆預檢與分批進度條) 與單人精準補寄工作台
 */

window.AdminMailView = function() {
  const { useState, useEffect, useMemo } = React;

  const DEFAULT_DRAFTS = {
    sender_config: {
      sender_name: '115學年度宜蘭縣簡報達人擂台賽工作小組',
      from_alias: '',
      reply_to: '',
      bcc_self: false,
      test_email: '',
      draft_images: { confirm: '', remind: '', result: '' },
      cert_templates: {
        student_pres_star: '',
        student_learn_star: '',
        teacher_pres_star: '',
        teacher_learn_star: '',
        save_pdf_to_drive: false,
        merge_teacher_emails: false
      }
    },
    email_confirm_subject: '【115簡報達人擂台賽】正式參賽與作品收件確認通知 — {學校}【{隊伍名稱}】',
    email_confirm_body:
`親愛的 {學校} 師生（參賽同學：{學生名單} ／ 指導老師：{指導老師}）您好：

感謝貴隊報名參與「{學年度}學年度 宜蘭縣國民中小學瘋學習簡報達人擂台賽」！
大會已完成貴隊之作品收件與形式審查，確認貴隊正式列入本屆參賽評審名單，基本資料如下：

■ 參賽組別：{參賽組別}
■ 學校名稱：{學校}
■ 隊伍名稱：{隊伍名稱}
■ 作品名稱：{作品名稱}
■ 參賽學生：{學生名單}
■ 指導老師：{指導老師}（主要聯絡人：{主要聯絡人}）

■ 貴隊提交之各項作品連結（請務必點擊下方連結自我檢核雲端權限是否皆已開啟為「知道連結的任何人皆可檢視」）：
{作品連結清單}

■ 後續重要時程提醒：
• 專家評審作業完成後，預計於 115年12月11日（五）公告成績，並以 Email 寄發評審委員指導評語回饋。
• 榮獲「特優、優等」之團隊，將受邀於 115年12月20日（日）出席「宜蘭縣科技競賽暨數位親子嘉年華」現場受獎及成果展現。

預祝貴隊展現探究熱情，勇奪佳績！

宜蘭縣政府教育網路中心 ／ 簡報達人擂台賽工作小組 敬上`,
    email_remind_subject: '【重要補件/權限提醒】{學年度}簡報達人擂台賽形式審查通知 — {學校}【{隊伍名稱}】',
    email_remind_body:
`親愛的 {學校} 指導老師（{指導老師}）與參賽同學（{學生名單}）您好：

感謝貴隊報名參與「{學年度}學年度 宜蘭縣瘋學習簡報達人擂台賽」（作品名稱：《{作品名稱}》）。
工作小組於進行賽前形式審查時，發現貴隊提交之作品資料有以下項目需請協助確認或補正：

■ 【審查需補正事項】：
{補件異常備註}

■ 貴隊目前登記之作品連結如下（請點擊測試是否已開啟「知道連結者皆可檢視」之公開共用權限）：
{作品連結清單}

■ 請於形式審查補正期限（115年11月16日 16:00）前完成權限開啟或補件，並回覆本信件或聯繫承辦單位確認，以免影響後續評審給分權益。

宜蘭縣政府教育網路中心 ／ 簡報達人擂台賽工作小組 敬上`,
    email_result_subject: '【成績公布與評審回饋】{學年度}簡報達人擂台賽評選結果通知 — {學校}【{隊伍名稱}】',
    email_result_body:
`親愛的 {學校} 師生（參賽同學：{學生名單} ／ 指導老師：{指導老師}）您好：

感謝貴隊熱情參與「{學年度}學年度 宜蘭縣國民中小學瘋學習簡報達人擂台賽」！
本屆賽事經評審委員專業評選與決審共識會議討論，貴隊作品《{作品名稱}》（組別：{參賽組別}）表現優異，評選結果如下：

■ 【貴隊榮獲獎項】：
{榮獲獎項總覽}

■ 【獎勵內容與領獎說明】：
{獎勵與頒獎說明}

■ 【評審委員專業指導與回饋】（依匿名方式呈現）：
{評審評語彙整}

再次肯定同學們在問題探究、心智圖邏輯思考與簡報表達上的用心投入，也感謝指導老師的辛勤帶領！

宜蘭縣政府教育網路中心 ／ 簡報達人擂台賽工作小組 敬上`
  };

  const CATEGORIES = window.APP_CONFIG?.ALL_CATEGORIES || [
    '宜蘭在地國中組', '宜蘭在地國小組',
    '環境永續國中組', '環境永續國小組',
    '校訂課程國中組', '校訂課程國小組'
  ];

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testingCert, setTestingCert] = useState(false);
  const [activeDraftTab, setActiveDraftTab] = useState('result'); // 'confirm' | 'remind' | 'result'
  const [msg, setMsg] = useState('');

  const [teams, setTeams] = useState([]);
  const [finalResults, setFinalResults] = useState([]);
  const [scores, setScores] = useState([]);
  const [sampleTeamId, setSampleTeamId] = useState('');
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // 附圖選擇器狀態
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [loadingImages, setLoadingImages] = useState(false);
  const [driveImages, setDriveImages] = useState([]);
  const [imagePickerFolderName, setImagePickerFolderName] = useState('我的雲端硬碟');

  // 證書測試目標
  const [testCertTarget, setTestCertTarget] = useState('student_pres_star');
  const [testCertSampleMode, setTestCertSampleMode] = useState('__LONGEST__');

  // 證書發送工作台狀態
  const [certCategoryFilter, setCertCategoryFilter] = useState('');
  const [certAwardFilter, setCertAwardFilter] = useState('all'); // 'all' | '簡報之星' | '學習之星'
  const [certStatusFilter, setCertStatusFilter] = useState('all'); // 'all' | 'unsent' | 'sent'
  const [includeResultMail, setIncludeResultMail] = useState(true);
  const [selectedCertTeamIds, setSelectedCertTeamIds] = useState({});
  const [dryRunModal, setDryRunModal] = useState(null);
  const [batchProgress, setBatchProgress] = useState(null); // { current, total, text }

  const [config, setConfig] = useState({
    current_year: window.APP_CONFIG.CURRENT_YEAR,
    export_folder_id: '',
    sender_config: DEFAULT_DRAFTS.sender_config,
    email_confirm_subject: DEFAULT_DRAFTS.email_confirm_subject,
    email_confirm_body: DEFAULT_DRAFTS.email_confirm_body,
    email_remind_subject: DEFAULT_DRAFTS.email_remind_subject,
    email_remind_body: DEFAULT_DRAFTS.email_remind_body,
    email_result_subject: DEFAULT_DRAFTS.email_result_subject,
    email_result_body: DEFAULT_DRAFTS.email_result_body,
    mail_env: { remaining_quota: null, gmail_aliases: [], active_account_email: '' }
  });

  useEffect(() => {
    loadAll();
  }, []);

  const extractDriveFileId = (raw) => {
    const str = String(raw || '').trim();
    if (!str) return '';
    const dMatch = str.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (dMatch && dMatch[1]) return dMatch[1];
    const idMatch = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (idMatch && idMatch[1]) return idMatch[1];
    return str;
  };

  const loadAll = async () => {
    setLoading(true);
    const [cfgRes, teamsRes, adminRes] = await Promise.all([
      window.ApiService.getSystemConfig(window.APP_CONFIG.CURRENT_YEAR),
      window.ApiService.getAllTeams(window.APP_CONFIG.CURRENT_YEAR),
      window.ApiService.getAdminResults(window.APP_CONFIG.CURRENT_YEAR)
    ]);

    if (cfgRes.status === 'success' && cfgRes.data) {
      const d = cfgRes.data;
      const mergedSender = {
        ...DEFAULT_DRAFTS.sender_config,
        ...(d.sender_config || {}),
        draft_images: {
          ...DEFAULT_DRAFTS.sender_config.draft_images,
          ...((d.sender_config && d.sender_config.draft_images) || {})
        },
        cert_templates: {
          ...DEFAULT_DRAFTS.sender_config.cert_templates,
          ...((d.sender_config && d.sender_config.cert_templates) || {})
        },
        test_email: (d.sender_config && d.sender_config.test_email) || (d.mail_env && d.mail_env.active_account_email) || ''
      };
      setConfig(prev => ({
        ...prev,
        ...d,
        sender_config: mergedSender,
        email_confirm_subject: d.email_confirm_subject || DEFAULT_DRAFTS.email_confirm_subject,
        email_confirm_body: d.email_confirm_body || DEFAULT_DRAFTS.email_confirm_body,
        email_remind_subject: d.email_remind_subject || DEFAULT_DRAFTS.email_remind_subject,
        email_remind_body: d.email_remind_body || DEFAULT_DRAFTS.email_remind_body,
        email_result_subject: d.email_result_subject || DEFAULT_DRAFTS.email_result_subject,
        email_result_body: d.email_result_body || DEFAULT_DRAFTS.email_result_body
      }));
    }

    if (teamsRes.status === 'success' && Array.isArray(teamsRes.data) && teamsRes.data.length > 0) {
      setTeams(teamsRes.data);
      setSampleTeamId(teamsRes.data[0].team_id || teamsRes.data[0].Team_ID || '');
    }
    if (adminRes && adminRes.status === 'success' && adminRes.data) {
      setFinalResults(Array.isArray(adminRes.data.final_results) ? adminRes.data.final_results : []);
      setScores(Array.isArray(adminRes.data.scores) ? adminRes.data.scores : []);
    }
    setLoading(false);
  };

  const handleSaveMailAndCertSettings = async () => {
    setSaving(true);
    setMsg('');
    const res = await window.ApiService.saveSystemConfig({
      current_year: config.current_year,
      Competition_Year: config.current_year,
      sender_config: config.sender_config,
      email_confirm_subject: config.email_confirm_subject,
      email_confirm_body: config.email_confirm_body,
      email_remind_subject: config.email_remind_subject,
      email_remind_body: config.email_remind_body,
      email_result_subject: config.email_result_subject,
      email_result_body: config.email_result_body
    });
    setSaving(false);
    if (res.status === 'success') {
      setMsg('✅ 郵件設定、三階段草稿與電子證書範本已儲存至雲端！');
    } else {
      setMsg(`❌ 儲存失敗：${res.message}`);
    }
  };

  const getActiveDraftKeys = () => {
    if (activeDraftTab === 'remind') {
      return { subjectKey: 'email_remind_subject', bodyKey: 'email_remind_body', label: '草稿 2：形式審查補件／權限提醒通知（J、K 欄）' };
    }
    if (activeDraftTab === 'result') {
      return { subjectKey: 'email_result_subject', bodyKey: 'email_result_body', label: '草稿 3：成績公布與評審評語通知（L、M 欄）' };
    }
    return { subjectKey: 'email_confirm_subject', bodyKey: 'email_confirm_body', label: '草稿 1：正式參賽確認通知（H、I 欄）' };
  };

  const handleInsertVariable = (token) => {
    const { bodyKey } = getActiveDraftKeys();
    setConfig(prev => ({ ...prev, [bodyKey]: (prev[bodyKey] || '') + token }));
  };

  const handleResetActiveTemplate = () => {
    const { subjectKey, bodyKey, label } = getActiveDraftKeys();
    if (!confirm(`確定要將「${label}」還原為無亂碼預設範本嗎？（記得點選儲存才會寫入試算表）`)) return;
    setConfig(prev => ({
      ...prev,
      [subjectKey]: DEFAULT_DRAFTS[subjectKey],
      [bodyKey]: DEFAULT_DRAFTS[bodyKey]
    }));
  };

  const handleOpenImagePicker = async () => {
    setShowImagePicker(true);
    setLoadingImages(true);
    const res = await window.ApiService.getDriveImages(extractDriveFileId(config.export_folder_id));
    setLoadingImages(false);
    if (res.status === 'success' && res.data) {
      setDriveImages(Array.isArray(res.data.images) ? res.data.images : []);
      setImagePickerFolderName(res.data.folder_name || '我的雲端硬碟');
    } else {
      alert('無法讀取雲端圖片：' + (res.message || '請確認 GAS 已授權 DriveApp 權限'));
    }
  };

  const getPreviewTeam = () => {
    const found = teams.find(t => String(t.team_id || t.Team_ID) === String(sampleTeamId));
    if (found) return found;
    return {
      competition_year: config.current_year || 115,
      category: '宜蘭在地國中組',
      team_name: '蘭陽小尖兵隊',
      group_name: '蘭陽小尖兵隊',
      school: '宜蘭國中（範例）',
      work_title: '宜蘭古城文化巡禮（範例作品）',
      student1_class: '八年一班',
      student1_name: '王小明',
      teacher1_name: '陳大文老師',
      teacher1_phone: '0912-345678',
      contact_person: '指導教師1'
    };
  };

  const renderLocalPreview = (rawText) => {
    const t = getPreviewTeam();
    const stuList = [
      t.student1_name ? `${t.student1_name}${t.student1_class ? '（' + t.student1_class + '）' : ''}` : '',
      t.student2_name ? `${t.student2_name}${t.student2_class ? '（' + t.student2_class + '）' : ''}` : '',
      t.student3_name ? `${t.student3_name}${t.student3_class ? '（' + t.student3_class + '）' : ''}` : ''
    ].filter(Boolean).join('、') || '王小明';
    const teacherList = [t.teacher1_name, t.teacher2_name].filter(Boolean).join('、') || '陳大文老師';
    const primaryContact = (t.contact_person === '指導教師2' && t.teacher2_name)
      ? `${t.teacher2_name} (${t.teacher2_phone || ''})`
      : `${t.teacher1_name || '陳大文老師'} (${t.teacher1_phone || t.contact_phone || ''})`;

    const linksBlock = [
      `• ■ 簡報檔連結：${t.slides_link || '（未提供）'}`,
      `• ■ Mindomo心智圖連結：${t.mindmap_link || '（未提供）'}`,
      `• ■ 說明影片檔連結：${t.video_link || '（未提供）'}`,
      `• ■ 著作權授權同意書：${t.consent_link || '（未提供）'}`
    ].join('\n');

    const tId = String(t.team_id || t.Team_ID || '').trim();
    const realFinal = tId ? finalResults.find(fr => String(fr.team_id || '').trim() === tId) : null;
    const realScores = tId ? scores.filter(s => String(s.team_id || '').trim() === tId) : [];

    const rankAward = realFinal ? String(realFinal.rank_award || '').trim() : '';
    const featureAward = realFinal ? String(realFinal.feature_award || '').trim() : '';
    const awardSummary = realFinal
      ? (rankAward && featureAward
          ? `恭喜榮獲 特色優選獎【${rankAward}】 暨 特色表現獎【${featureAward}】殊榮！`
          : rankAward ? `恭喜榮獲 特色優選獎【${rankAward}】殊榮！`
          : featureAward ? `恭喜榮獲 特色表現獎【${featureAward}】肯定！`
          : '感謝貴隊完成本屆簡報達人擂台賽全程挑戰！')
      : '恭喜榮獲 特色優選獎【特優】 暨 特色表現獎【簡報之星】殊榮！（範例）';

    const effRank = realFinal ? rankAward : '特優';
    const effFeature = realFinal ? featureAward : '簡報之星';
    const rewardLines = [];
    if (effRank === '特優') rewardLines.push('• 【特優獎獎勵】：每位參賽學生可獲 3,000 點 e幣及獎狀乙張；指導教師可獲 3,000 點 e幣及行政敘獎。');
    else if (effRank === '優等') rewardLines.push('• 【優等獎獎勵】：每位參賽學生可獲 2,000 點 e幣及獎狀乙張；指導教師可獲 2,000 點 e幣及行政敘獎。');
    if (effFeature === '簡報之星') rewardLines.push('• 【簡報之星獎勵】：每位參賽學生可獲 2,000 點 e幣及獎品乙份；指導教師可獲 2,000 點 e幣。');
    else if (effFeature === '學習之星') rewardLines.push('• 【學習之星獎勵】：每位參賽學生可獲 500 點 e幣；指導教師可獲 500 點 e幣。');
    if (effRank === '特優' || effRank === '優等') {
      rewardLines.push(`• ★ 【頒獎典禮暨成果展現邀請】：貴隊榮獲「${effRank}」，誠摯邀請貴隊師生於 115年12月20日（日）出席「宜蘭縣科技競賽暨數位親子嘉年華」活動現場受獎及成果展現！`);
    }

    const chineseNums = ['一', '二', '三', '四'];
    const validComments = realScores.map(s => String(s.comment || '').trim()).filter(Boolean);
    const commentsSummary = validComments.length > 0
      ? validComments.map((c, idx) => `• 評審委員${chineseNums[idx] || (idx + 1)} 回饋：\n  ${c}`).join('\n\n')
      : '• （範例評語）主題探究深入，心智圖架構十分清晰。';

    const currentDraftImgId = extractDriveFileId((config.sender_config?.draft_images || {})[activeDraftTab] || '');
    const map = {
      '{學年度}': String(t.competition_year || 115),
      '{參賽組別}': t.category || '宜蘭在地國中組',
      '{隊伍名稱}': t.team_name || t.group_name || '蘭陽小尖兵隊',
      '{隊名}': t.team_name || t.group_name || '蘭陽小尖兵隊',
      '{學校}': t.school || '宜蘭國中',
      '{作品名稱}': t.work_title || '宜蘭古城文化巡禮',
      '{作品說明}': t.description || '',
      '{學生名單}': stuList,
      '{指導老師}': teacherList,
      '{主要聯絡人}': primaryContact,
      '{聯絡人}': primaryContact,
      '{作品連結清單}': linksBlock,
      '{補件異常備註}': t.link_note || '（無異常備註）',
      '{特色優選獎}': rankAward || '—',
      '{特色表現獎}': featureAward || '—',
      '{榮獲獎項總覽}': awardSummary,
      '{獎勵與頒獎說明}': rewardLines.join('\n') || '• 相關獎勵將依大會活動計畫規定核發。',
      '{評審評語彙整}': commentsSummary,
      '{附圖}': currentDraftImgId ? '[已設定內文附圖：將顯示於此處]' : ''
    };

    let out = String(rawText || '').replace(/\uFFFD+/g, '');
    Object.keys(map).forEach(k => { out = out.split(k).join(map[k]); });
    return out;
  };

  const handleSendTestEmail = async () => {
    const targetEmail = String(config.sender_config?.test_email || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      alert('請先在「測試收件人信箱」輸入有效的 Email 地址！');
      return;
    }
    const { subjectKey, bodyKey } = getActiveDraftKeys();
    setSendingTest(true);
    await handleSaveMailAndCertSettings();

    const res = await window.ApiService.sendTestEmail({
      year: config.current_year,
      template_type: activeDraftTab,
      test_email: targetEmail,
      subject: config[subjectKey],
      body: config[bodyKey],
      sender_config: config.sender_config,
      sample_team_id: sampleTeamId
    });
    setSendingTest(false);
    if (res.status === 'success') {
      setMsg(res.message);
      if (res.data?.mail_env) setConfig(prev => ({ ...prev, mail_env: res.data.mail_env }));
      alert(res.message);
    } else {
      alert('❌ 測試信寄送失敗：' + res.message);
    }
  };

  const handleTestCertificate = async () => {
    const targetEmail = String(config.sender_config?.test_email || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      alert('請先在上方「測試收件人信箱」輸入您的 Email，測試 PDF 會寄到該信箱！');
      return;
    }
    const tplId = extractDriveFileId((config.sender_config?.cert_templates || {})[testCertTarget] || '');
    if (!tplId) {
      alert('請先在對應欄位貼上 Google 簡報證書範本網址或 ID！');
      return;
    }

    setTestingCert(true);
    await handleSaveMailAndCertSettings();
    const res = await window.ApiService.testCertificate({
      year: config.current_year,
      test_email: targetEmail,
      test_target: testCertTarget,
      template_id: tplId,
      sample_team_id: testCertSampleMode,
      sender_config: config.sender_config
    });
    setTestingCert(false);
    if (res.status === 'success') {
      setMsg(res.message);
      if (res.data?.mail_env) setConfig(prev => ({ ...prev, mail_env: res.data.mail_env }));
      alert(res.message + '\n\n請到信箱打開附件 PDF 檢查版面！');
    } else {
      alert('❌ 測試產生證書失敗：' + res.message);
    }
  };

  // 解析 Memo 中的 [證書:...(S1,S2,T1)] 已寄角色集合
  const parseCertSentRoles = (memoStr) => {
    const set = new Set();
    const m = String(memoStr || '').match(/\[證書:[^()\]]*\(([^)]+)\)\]/);
    if (m && m[1]) {
      m[1].split(',').map(s => s.trim()).filter(Boolean).forEach(r => set.add(r));
    }
    return set;
  };

  const isValidEmail = (em) => {
    const s = String(em || '').trim();
    return s && s !== '無' && s !== '略' && s !== '-' && s.includes('@');
  };

  // 彙整所有符合「簡報之星／學習之星」資格的隊伍與成員明細
  const eligibleCertTeams = useMemo(() => {
    const finalMap = {};
    finalResults.forEach(fr => {
      const tid = String(fr.team_id || '').trim();
      if (tid) finalMap[tid] = fr;
    });

    return teams.map(t => {
      const tid = String(t.team_id || t.Team_ID || '').trim();
      const fr = finalMap[tid];
      const featureAward = fr ? String(fr.feature_award || '').trim() : '';
      if (featureAward !== '簡報之星' && featureAward !== '學習之星') return null;

      const sentRoles = parseCertSentRoles(t.memo || t.Memo || '');
      const students = [1, 2, 3].map(idx => {
        const name = String(t[`student${idx}_name`] || t[`Student${idx}_Name`] || '').trim();
        if (!name) return null;
        const cls = String(t[`student${idx}_class`] || t[`Student${idx}_Class`] || '').trim();
        const email = String(t[`student${idx}_email`] || t[`Student${idx}_Email`] || '').trim();
        const role = `S${idx}`;
        return { role, name, cls, email, hasEmail: isValidEmail(email), sent: sentRoles.has(role) };
      }).filter(Boolean);

      const teachers = [1, 2].map(idx => {
        const name = String(t[`teacher${idx}_name`] || t[`Teacher${idx}_Name`] || '').trim();
        if (!name) return null;
        const email = String(t[`teacher${idx}_email`] || t[`Teacher${idx}_Email`] || '').trim();
        const role = `T${idx}`;
        return { role, name, email, hasEmail: isValidEmail(email), sent: sentRoles.has(role) };
      }).filter(Boolean);

      const allMembers = [...students, ...teachers];
      const allSent = allMembers.length > 0 && allMembers.every(m => m.sent);
      const anySent = allMembers.some(m => m.sent);

      return {
        raw: t,
        team_id: tid,
        category: String(t.category || t.Category || ''),
        school: String(t.school || t.School || ''),
        team_name: String(t.team_name || t.Team_Name || (t.group_name !== t.category ? (t.group_name || '') : '')),
        work_title: String(t.work_title || t.Work_Title || ''),
        rank_award: fr ? String(fr.rank_award || '').trim() : '',
        feature_award: featureAward,
        memo: String(t.memo || t.Memo || ''),
        students,
        teachers,
        allSent,
        anySent
      };
    }).filter(Boolean);
  }, [teams, finalResults]);

  const filteredCertTeams = useMemo(() => {
    return eligibleCertTeams.filter(item => {
      if (certCategoryFilter && item.category !== certCategoryFilter) return false;
      if (certAwardFilter !== 'all' && item.feature_award !== certAwardFilter) return false;
      if (certStatusFilter === 'unsent' && item.allSent) return false;
      if (certStatusFilter === 'sent' && !item.anySent) return false;
      return true;
    });
  }, [eligibleCertTeams, certCategoryFilter, certAwardFilter, certStatusFilter]);

  const toggleSelectTeam = (tid) => {
    setSelectedCertTeamIds(prev => ({ ...prev, [tid]: !prev[tid] }));
  };

  const selectAllFiltered = (checked) => {
    const next = { ...selectedCertTeamIds };
    filteredCertTeams.forEach(item => { next[item.team_id] = checked; });
    setSelectedCertTeamIds(next);
  };

  // 開啟寄前防呆預檢 (Dry Run)
  const handleOpenDryRun = () => {
    const chosen = filteredCertTeams.filter(it => !!selectedCertTeamIds[it.team_id]);
    if (chosen.length === 0) {
      alert('請先勾選至少 1 支要寄送證書的隊伍！');
      return;
    }

    const certTpls = config.sender_config?.cert_templates || {};
    const warnings = [];
    let studentDirect = 0;
    let studentForward = 0;
    let teacherCount = 0;
    const teacherEmailsSet = new Set();

    chosen.forEach(it => {
      const isPres = it.feature_award === '簡報之星';
      const stuTpl = extractDriveFileId(isPres ? certTpls.student_pres_star : certTpls.student_learn_star);
      const teaTpl = extractDriveFileId(isPres ? certTpls.teacher_pres_star : certTpls.teacher_learn_star);
      if (!stuTpl) warnings.push(`尚未設定「${it.feature_award}」學生證書範本`);
      if (!teaTpl) warnings.push(`尚未設定「${it.feature_award}」指導教師證書範本`);

      const hasValidTeacher = it.teachers.some(t => t.hasEmail);
      it.students.forEach(s => {
        if (s.hasEmail) studentDirect++;
        else if (hasValidTeacher) studentForward++;
        else warnings.push(`${it.school} ${s.name}：學生與指導老師皆無有效信箱，將無法寄出`);
      });
      it.teachers.forEach(t => {
        if (t.hasEmail) {
          teacherCount++;
          teacherEmailsSet.add(t.email.toLowerCase());
        }
      });
    });

    const mergeTeachers = !!certTpls.merge_teacher_emails;
    const estimatedEmails = studentDirect + (mergeTeachers ? teacherEmailsSet.size : teacherCount);

    setDryRunModal({
      teams: chosen,
      studentDirect,
      studentForward,
      teacherCount,
      uniqueTeachers: teacherEmailsSet.size,
      estimatedEmails,
      mergeTeachers,
      warnings: Array.from(new Set(warnings))
    });
  };

  // 分批執行寄送 (每次 2 隊，避免 GAS 6 分鐘超時)
  const executeBatchCertificates = async () => {
    if (!dryRunModal) return;
    const targetTeams = dryRunModal.teams;
    setDryRunModal(null);

    await handleSaveMailAndCertSettings();

    const batchSize = 2;
    const total = targetTeams.length;
    let totalCerts = 0;
    let totalEmails = 0;
    const allSkipped = [];
    const memoUpdates = {};

    for (let i = 0; i < total; i += batchSize) {
      const slice = targetTeams.slice(i, i + batchSize);
      const ids = slice.map(t => t.team_id);
      setBatchProgress({
        current: Math.min(i + batchSize, total),
        total,
        text: `正在產生 PDF 證書並寄送第 ${i + 1} ～ ${Math.min(i + batchSize, total)} 隊（共 ${total} 隊）...`
      });

      const res = await window.ApiService.sendCertificates({
        year: config.current_year,
        team_ids: ids,
        include_result_mail: includeResultMail,
        merge_teacher_emails: !!config.sender_config?.cert_templates?.merge_teacher_emails,
        sender_config: config.sender_config,
        subject: config.email_result_subject,
        body: config.email_result_body
      });

      if (res.status === 'success' && res.data) {
        totalCerts += (res.data.generated_certs_count || 0);
        totalEmails += (res.data.sent_emails_count || 0);
        if (Array.isArray(res.data.skipped_notes)) allSkipped.push(...res.data.skipped_notes);
        if (res.data.updated_memos) Object.assign(memoUpdates, res.data.updated_memos);
        if (res.data.mail_env) setConfig(prev => ({ ...prev, mail_env: res.data.mail_env }));
      } else {
        allSkipped.push(`批次 ${i + 1}~${i + slice.length} 失敗：${res.message || '未知錯誤'}`);
      }
    }

    if (Object.keys(memoUpdates).length > 0) {
      setTeams(prev => prev.map(t => {
        const tid = String(t.team_id || t.Team_ID || '').trim();
        return memoUpdates[tid] ? { ...t, memo: memoUpdates[tid], Memo: memoUpdates[tid] } : t;
      }));
    }

    setBatchProgress(null);
    alert(
      `🎉 證書批次作業完成！\n` +
      `• 共產生：${totalCerts} 份個人 PDF 證書\n` +
      `• 共寄出：${totalEmails} 封信件\n` +
      (allSkipped.length > 0 ? `\n⚠️ 提醒：\n${allSkipped.join('\n')}` : '')
    );
  };

  // 單人精準補寄
  const handleSingleMemberResend = async (teamItem, memberRole, memberLabel) => {
    if (!confirm(`確定要單獨產生並補寄「${teamItem.school} ${memberLabel}」的【${teamItem.feature_award}】PDF 證書嗎？`)) return;
    setBatchProgress({ current: 1, total: 1, text: `正在補寄 ${teamItem.school} ${memberLabel} 的電子證書...` });
    await handleSaveMailAndCertSettings();

    const res = await window.ApiService.sendCertificates({
      year: config.current_year,
      team_ids: [teamItem.team_id],
      target_roles: [memberRole],
      include_result_mail: includeResultMail,
      merge_teacher_emails: false,
      sender_config: config.sender_config,
      subject: config.email_result_subject,
      body: config.email_result_body
    });
    setBatchProgress(null);

    if (res.status === 'success' && res.data) {
      if (res.data.updated_memos) {
        setTeams(prev => prev.map(t => {
          const tid = String(t.team_id || t.Team_ID || '').trim();
          return res.data.updated_memos[tid] ? { ...t, memo: res.data.updated_memos[tid], Memo: res.data.updated_memos[tid] } : t;
        }));
      }
      if (res.data.mail_env) setConfig(prev => ({ ...prev, mail_env: res.data.mail_env }));
      alert(res.message);
    } else {
      alert('❌ 補寄失敗：' + (res.message || '請檢查範本設定或 Slides 授權'));
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-400 font-bold">郵件與電子證書中心載入中...</div>;

  const { subjectKey, bodyKey, label: activeDraftLabel } = getActiveDraftKeys();
  const aliases = Array.isArray(config.mail_env?.gmail_aliases) ? config.mail_env.gmail_aliases : [];
  const commonTags = ['{學年度}', '{參賽組別}', '{學校}', '{隊伍名稱}', '{作品名稱}', '{學生名單}', '{指導老師}', '{主要聯絡人}'];
  const extraTags = activeDraftTab === 'confirm'
    ? ['{作品連結清單}', '{作品說明}', '{附圖}']
    : activeDraftTab === 'remind'
    ? ['{補件異常備註}', '{作品連結清單}', '{附圖}']
    : ['{榮獲獎項總覽}', '{獎勵與頒獎說明}', '{評審評語彙整}', '{特色優選獎}', '{特色表現獎}', '{附圖}'];

  const certTpls = config.sender_config?.cert_templates || {};

  return (
    <div className="space-y-6 max-w-6xl">
      {msg && (
        <div className="p-4 bg-amber-50 text-amber-950 border-2 border-amber-300 rounded-xl text-sm font-bold shadow-xs flex items-center justify-between">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} className="text-amber-700 hover:text-amber-950 font-black ml-4 cursor-pointer">✕</button>
        </div>
      )}

      {batchProgress && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 text-center">
            <span className="material-icons text-4xl text-emerald-700 animate-spin">autorenew</span>
            <h3 className="text-lg font-black text-gray-900">電子證書產生與寄送中</h3>
            <p className="text-sm font-bold text-gray-600">{batchProgress.text}</p>
            <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
              <div
                className="bg-emerald-600 h-3 transition-all duration-300"
                style={{ width: `${Math.round((batchProgress.current / Math.max(batchProgress.total, 1)) * 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-400">請勿關閉視窗，系統正分批套印 Google 簡報並轉出 PDF 寄送...</p>
          </div>
        </div>
      )}

      {/* ==================== 區塊 1：寄件身分與額度設定 ==================== */}
      <div className="bg-white p-6 rounded-2xl border-2 border-stone-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-stone-200 pb-3">
          <div>
            <h2 className="text-lg font-black text-stone-900 flex items-center">
              <span className="material-icons text-amber-800 mr-1.5">badge</span>
              1. 寄件身分與公用信箱設定
            </h2>
            <p className="text-xs text-gray-600 mt-0.5">設定寄件顯示名稱、公用別名、回覆信箱與測試收件人（同時供通知郵件與電子證書使用）</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 bg-amber-50 border border-amber-300 rounded-lg font-bold text-amber-900">寄件帳號：{config.mail_env?.active_account_email || "GAS 授權帳號"}</span>
            <span className="px-3 py-1.5 bg-emerald-50 border border-emerald-300 rounded-lg font-black text-emerald-800">今日剩餘額度：{config.mail_env?.remaining_quota ?? "讀取中"} 封</span>
            <button type="button" onClick={handleSaveMailAndCertSettings} disabled={saving} className="px-4 py-2 bg-amber-900 hover:bg-amber-950 text-white rounded-xl font-black text-xs shadow flex items-center cursor-pointer shrink-0">
              <span className="material-icons text-sm mr-1">save</span>{saving ? "儲存中..." : "儲存全部郵件與證書設定"}
            </button>
          </div>
        </div>
        {/* 寄件人與公用信箱設定 */}
        <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200 space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-gray-700 mb-1">寄件單位顯示名稱</label>
              <input
                type="text"
                value={config.sender_config?.sender_name || ''}
                onChange={(e) => setConfig({ ...config, sender_config: { ...config.sender_config, sender_name: e.target.value } })}
                className="w-full p-2 border rounded-lg bg-white font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-gray-700 mb-1">公用信箱寄件別名 (Alias)</label>
              {aliases.length > 0 ? (
                <select
                  value={config.sender_config?.from_alias || ''}
                  onChange={(e) => setConfig({ ...config, sender_config: { ...config.sender_config, from_alias: e.target.value } })}
                  className="w-full p-2 border rounded-lg bg-white font-bold"
                >
                  <option value="">（使用預設帳號寄出）</option>
                  {aliases.map(al => <option key={al} value={al}>{al}</option>)}
                </select>
              ) : (
                <input
                  type="email"
                  value={config.sender_config?.from_alias || ''}
                  onChange={(e) => setConfig({ ...config, sender_config: { ...config.sender_config, from_alias: e.target.value } })}
                  placeholder="留空則使用目前授權帳號"
                  className="w-full p-2 border rounded-lg bg-white"
                />
              )}
            </div>
            <div>
              <label className="block font-bold text-gray-700 mb-1">回覆信箱 (Reply-To)</label>
              <input
                type="email"
                value={config.sender_config?.reply_to || ''}
                onChange={(e) => setConfig({ ...config, sender_config: { ...config.sender_config, reply_to: e.target.value } })}
                placeholder="承辦人或團隊公用信箱"
                className="w-full p-2 border rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-bold text-gray-700 mb-1">測試收件人信箱</label>
              <input
                type="email"
                value={config.sender_config?.test_email || ''}
                onChange={(e) => setConfig({ ...config, sender_config: { ...config.sender_config, test_email: e.target.value } })}
                placeholder="輸入您的 Email 收測試信/證書"
                className="w-full p-2 border-2 border-amber-400 rounded-lg bg-white font-bold"
              />
            </div>
          </div>
          <label className="flex items-center space-x-2 cursor-pointer text-gray-700 font-semibold">
            <input
              type="checkbox"
              checked={!!config.sender_config?.bcc_self}
              onChange={(e) => setConfig({ ...config, sender_config: { ...config.sender_config, bcc_self: e.target.checked } })}
              className="w-4 h-4 accent-amber-900"
            />
            <span>發送通知信時，自動密件副本 (BCC) 一份至上方「回覆信箱」留存備查</span>
          </label>
        </div>
      </div>

      {/* ==================== 區塊 2：通知郵件（三階段草稿、內文附圖與測試信） ==================== */}
      <div className="bg-white p-6 rounded-2xl border-2 border-amber-200 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-amber-200 pb-3">
          <div>
            <h2 className="text-lg font-black text-amber-950 flex items-center">
              <span className="material-icons text-amber-800 mr-1.5">mark_email_read</span>
              2. 通知郵件 — 三階段信件草稿、內文附圖與測試信（Year_Config H ～ M 欄）
            </h2>
            <p className="text-xs text-gray-600 mt-0.5">支援三封草稿獨立內文附圖、真實資料套印預覽與測試信發送</p>
          </div>
        </div>
        {/* 3 個草稿頁籤 */}
        <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
          {[
            { id: 'confirm', label: '📄 1. 正式參賽確認通知 (H、I 欄)', activeCls: 'bg-emerald-800 text-white border-emerald-950' },
            { id: 'remind', label: '■ 2. 形式審查補件／權限提醒 (J、K 欄)', activeCls: 'bg-amber-700 text-white border-amber-900' },
            { id: 'result', label: '★ 3. 成績公布與評審評語通知 (L、M 欄)', activeCls: 'bg-indigo-800 text-white border-indigo-950' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveDraftTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                activeDraftTab === tab.id ? `${tab.activeCls} shadow-xs` : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="text-xs">
          <label className="block font-black text-gray-800 mb-1">信件主旨草稿 ({activeDraftLabel})</label>
          <input
            type="text"
            value={config[subjectKey] || ''}
            onChange={(e) => setConfig({ ...config, [subjectKey]: e.target.value })}
            className="w-full p-2.5 border-2 border-gray-300 rounded-xl font-bold text-sm text-gray-900"
          />
        </div>

        {/* 本草稿內文附圖設定 */}
        <div className="bg-sky-50/70 p-3.5 rounded-xl border border-sky-200 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-black text-sky-950 flex items-center">
              <span className="material-icons text-sky-700 text-base mr-1">image</span>
              本草稿內文附圖設定（直接嵌在信件內文顯示，三封草稿可各自設定）
            </label>
            <span className="text-[11px] text-sky-800 font-bold">
              可插入 <code>{'{附圖}'}</code> 指定位置；未插標籤時自動附於信末
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={(config.sender_config?.draft_images || {})[activeDraftTab] || ''}
              onChange={(e) => {
                const cleanId = extractDriveFileId(e.target.value);
                setConfig(prev => ({
                  ...prev,
                  sender_config: {
                    ...prev.sender_config,
                    draft_images: { ...(prev.sender_config?.draft_images || {}), [activeDraftTab]: cleanId }
                  }
                }));
              }}
              placeholder="貼上 Google Drive 圖片分享網址或檔案 ID（建議 2MB 以內 JPG/PNG）"
              className="flex-1 p-2 bg-white border border-sky-300 rounded-lg font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleOpenImagePicker}
              className="px-3 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-lg font-bold flex items-center justify-center cursor-pointer shrink-0"
            >
              <span className="material-icons text-sm mr-1">photo_library</span>從雲端資料夾選圖
            </button>
            {extractDriveFileId((config.sender_config?.draft_images || {})[activeDraftTab]) && (
              <button
                type="button"
                onClick={() => setConfig(prev => ({
                  ...prev,
                  sender_config: {
                    ...prev.sender_config,
                    draft_images: { ...(prev.sender_config?.draft_images || {}), [activeDraftTab]: '' }
                  }
                }))}
                className="px-2.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-bold cursor-pointer shrink-0"
              >
                清除
              </button>
            )}
          </div>
          {showImagePicker && (
            <div className="mt-2 p-3 bg-white border border-sky-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sky-950">📂 雲端圖片清單（{imagePickerFolderName}）</span>
                <button type="button" onClick={() => setShowImagePicker(false)} className="text-gray-500 font-bold cursor-pointer">✕ 關閉</button>
              </div>
              {loadingImages ? (
                <div className="py-2 text-center text-sky-800 font-bold">讀取雲端圖片中...</div>
              ) : driveImages.length === 0 ? (
                <div className="py-2 text-center text-gray-400">此資料夾內目前無 JPG/PNG 圖片檔</div>
              ) : (
                <div className="max-h-40 overflow-y-auto divide-y divide-gray-100 border rounded-lg">
                  {driveImages.map(img => (
                    <div key={img.id} className="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-sky-50">
                      <span className="font-bold text-gray-800 truncate">{img.name} ({img.size_kb} KB)</span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfig(prev => ({
                            ...prev,
                            sender_config: {
                              ...prev.sender_config,
                              draft_images: { ...(prev.sender_config?.draft_images || {}), [activeDraftTab]: img.id }
                            }
                          }));
                          setShowImagePicker(false);
                        }}
                        className="px-2.5 py-1 bg-sky-700 text-white rounded text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        選用此圖
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 套印變數按鈕 */}
        <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 space-y-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-gray-600 mr-1">基本變數：</span>
            {commonTags.map(tag => (
              <button key={tag} type="button" onClick={() => handleInsertVariable(tag)} className="px-2 py-1 bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-md font-mono font-bold text-[11px] cursor-pointer">
                +{tag}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-indigo-800 mr-1">智慧區塊：</span>
            {extraTags.map(tag => (
              <button key={tag} type="button" onClick={() => handleInsertVariable(tag)} className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-300 rounded-md font-mono font-black text-[11px] cursor-pointer">
                +{tag}
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs">
          <div className="flex justify-between items-center mb-1">
            <label className="font-black text-gray-800">信件內文草稿 (Body)</label>
            <button type="button" onClick={handleResetActiveTemplate} className="text-amber-800 hover:underline font-bold cursor-pointer">
              ↺ 還原為無亂碼預設範本
            </button>
          </div>
          <textarea
            rows={11}
            value={config[bodyKey] || ''}
            onChange={(e) => setConfig({ ...config, [bodyKey]: e.target.value })}
            className="w-full p-3 border-2 border-gray-300 rounded-xl text-sm font-mono leading-relaxed"
          />
        </div>

        {/* 測試樣本隊伍 + 預覽 + 寄送測試信 */}
        <div className="bg-stone-100 p-4 rounded-xl border border-stone-300 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black text-gray-800">套印測試樣本隊伍：</span>
            <select
              value={sampleTeamId}
              onChange={(e) => setSampleTeamId(e.target.value)}
              className="p-2 border border-stone-400 rounded-lg bg-white font-bold max-w-xs"
            >
              {teams.length === 0 ? <option value="">（無真實隊伍，使用內建範例）</option> : teams.map(t => (
                <option key={t.team_id || t.Team_ID} value={t.team_id || t.Team_ID}>
                  {t.school}【{t.team_name || t.group_name || ''}】— {t.work_title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="px-4 py-2.5 bg-white hover:bg-stone-200 text-stone-900 border-2 border-stone-400 rounded-xl font-black flex items-center cursor-pointer"
            >
              <span className="material-icons text-sm mr-1">visibility</span>螢幕即時預覽
            </button>
            <button
              type="button"
              onClick={handleSendTestEmail}
              disabled={sendingTest}
              className="px-4 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl font-black flex items-center cursor-pointer"
            >
              <span className="material-icons text-sm mr-1">send</span>
              {sendingTest ? '寄送測試信中...' : '📤 寄送測試信給我'}
            </button>
          </div>
        </div>
      </div>
      {/* ==================== 區塊 3：電子證書設定與個人補寄工作台 ==================== */}
      <div className="bg-white p-6 rounded-2xl border-2 border-emerald-200 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-emerald-200 pb-3">
          <div>
            <h2 className="text-lg font-black text-emerald-950 flex items-center">
              <span className="material-icons text-emerald-700 mr-1.5">workspace_premium</span>
              簡報之星／學習之星 — Google 簡報電子證書中心
            </h2>
            <p className="text-xs text-gray-600 mt-0.5">
              使用 Google 簡報套印個人專屬 PDF 證書（支援學生與指導教師），無信箱之學生自動附於指導教師信件代轉
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveMailAndCertSettings}
            disabled={saving}
            className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-black text-xs shadow flex items-center cursor-pointer shrink-0"
          >
            <span className="material-icons text-sm mr-1">save</span>
            {saving ? '儲存中...' : '儲存全部郵件與證書設定'}
          </button>
        </div>

        {/* 4 格 Google 簡報範本設定 */}
        <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-emerald-950 text-xs">📄 Google 簡報範本網址／ID（文字請直接放在簡報上，無字底圖設為投影片背景）</span>
            <span className="text-[11px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
              可用標籤：{'{{學年度}} {{參賽組別}} {{隊伍名稱}} {{學校}} {{班級}} {{姓名}} {{作品名稱}} {{獎項}} {{證書編號}}'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {[
              { key: 'student_pres_star', label: '🌟 學生證書 — 【簡報之星】範本網址／ID' },
              { key: 'student_learn_star', label: '🌱 學生證書 — 【學習之星】範本網址／ID' },
              { key: 'teacher_pres_star', label: '👩‍🏫 指導教師證書 — 【簡報之星】範本（可與學習之星貼同一份）' },
              { key: 'teacher_learn_star', label: '👨‍🏫 指導教師證書 — 【學習之星】範本（可與簡報之星貼同一份）' }
            ].map(item => {
              const val = certTpls[item.key] || '';
              return (
                <div key={item.key} className="bg-white p-3 rounded-xl border border-emerald-200 space-y-1.5">
                  <label className="block font-black text-gray-800">{item.label}</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => {
                        const cleanId = extractDriveFileId(e.target.value);
                        setConfig(prev => ({
                          ...prev,
                          sender_config: {
                            ...prev.sender_config,
                            cert_templates: { ...(prev.sender_config?.cert_templates || {}), [item.key]: cleanId }
                          }
                        }));
                      }}
                      placeholder="貼上 Google 簡報網址或 ID"
                      className="flex-1 p-2 border rounded-lg font-mono text-xs"
                    />
                    {val && (
                      <a
                        href={`https://docs.google.com/presentation/d/${val}/edit`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg font-bold flex items-center shrink-0"
                      >
                        開啟
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center space-x-2 cursor-pointer font-bold text-gray-700">
                <input
                  type="checkbox"
                  checked={!!certTpls.merge_teacher_emails}
                  onChange={(e) => setConfig(prev => ({
                    ...prev,
                    sender_config: {
                      ...prev.sender_config,
                      cert_templates: { ...(prev.sender_config?.cert_templates || {}), merge_teacher_emails: e.target.checked }
                    }
                  }))}
                  className="w-4 h-4 accent-emerald-700"
                />
                <span>同位指導老師若指導多隊，自動合併為 1 封信寄送</span>
              </label>

              <label className="flex items-center space-x-2 cursor-pointer font-bold text-gray-700">
                <input
                  type="checkbox"
                  checked={!!certTpls.save_pdf_to_drive}
                  onChange={(e) => setConfig(prev => ({
                    ...prev,
                    sender_config: {
                      ...prev.sender_config,
                      cert_templates: { ...(prev.sender_config?.cert_templates || {}), save_pdf_to_drive: e.target.checked }
                    }
                  }))}
                  className="w-4 h-4 accent-emerald-700"
                />
                <span>同步留存產出的 PDF 至雲端「電子證書」資料夾</span>
              </label>
            </div>

            {/* 測試產出 1 張證書 PDF */}
            <div className="flex flex-wrap items-center gap-2 bg-white px-3 py-2 rounded-xl border border-emerald-300">
              <select
                value={testCertTarget}
                onChange={(e) => setTestCertTarget(e.target.value)}
                className="p-1.5 border rounded-lg text-xs font-bold"
              >
                <option value="student_pres_star">學生-簡報之星</option>
                <option value="student_learn_star">學生-學習之星</option>
                <option value="teacher_pres_star">教師-簡報之星</option>
                <option value="teacher_learn_star">教師-學習之星</option>
              </select>
              <select
                value={testCertSampleMode}
                onChange={(e) => setTestCertSampleMode(e.target.value)}
                className="p-1.5 border rounded-lg text-xs font-bold max-w-[170px]"
              >
                <option value="__LONGEST__">★ 挑作品名最長隊伍測試</option>
                {teams.map(t => (
                  <option key={t.team_id || t.Team_ID} value={t.team_id || t.Team_ID}>
                    {t.school}《{(t.work_title || '').slice(0, 10)}》
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleTestCertificate}
                disabled={testingCert}
                className="px-3 py-1.5 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-xs font-black cursor-pointer shrink-0"
              >
                {testingCert ? '產製寄送中...' : '🧪 測試 1 張 PDF 寄給我'}
              </button>
            </div>
          </div>
        </div>

        {/* 批次發送與個人補寄工作台 */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-50 p-3 rounded-xl border border-stone-200 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={certCategoryFilter}
                onChange={(e) => setCertCategoryFilter(e.target.value)}
                className="p-2 border rounded-lg font-bold bg-white"
              >
                <option value="">全部組別 ({eligibleCertTeams.length} 隊獲特色獎)</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                value={certAwardFilter}
                onChange={(e) => setCertAwardFilter(e.target.value)}
                className="p-2 border rounded-lg font-bold bg-white"
              >
                <option value="all">全部特色獎</option>
                <option value="簡報之星">🌟 簡報之星</option>
                <option value="學習之星">🌱 學習之星</option>
              </select>
              <select
                value={certStatusFilter}
                onChange={(e) => setCertStatusFilter(e.target.value)}
                className="p-2 border rounded-lg font-bold bg-white"
              >
                <option value="all">全部寄送狀態</option>
                <option value="unsent">⚪ 尚有未寄成員</option>
                <option value="sent">🟢 已有寄送紀錄</option>
              </select>
              <label className="flex items-center space-x-1.5 font-bold text-emerald-900 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeResultMail}
                  onChange={(e) => setIncludeResultMail(e.target.checked)}
                  className="accent-emerald-700"
                />
                <span>同步附上成績公布內文（每人只收 1 封信）</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => selectAllFiltered(true)}
                className="px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg font-bold hover:bg-gray-100 cursor-pointer"
              >
                全選
              </button>
              <button
                type="button"
                onClick={() => selectAllFiltered(false)}
                className="px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg font-bold hover:bg-gray-100 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleOpenDryRun}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-black flex items-center shadow-xs cursor-pointer"
              >
                <span className="material-icons text-sm mr-1">send</span>
                預檢並批次寄送所選隊伍
              </button>
            </div>
          </div>

          {filteredCertTeams.length === 0 ? (
            <div className="p-6 text-center text-gray-400 border rounded-xl text-sm">
              目前無符合條件的「簡報之星／學習之星」獲獎隊伍（請先於【共識會議與成績總表】存檔得獎名單）。
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredCertTeams.map(item => (
                <div key={item.team_id} className="border border-stone-200 rounded-xl p-3.5 bg-white hover:border-emerald-400 transition text-xs space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!selectedCertTeamIds[item.team_id]}
                        onChange={() => toggleSelectTeam(item.team_id)}
                        className="w-4 h-4 accent-emerald-700"
                      />
                      <span className="px-2 py-0.5 bg-stone-100 text-stone-700 rounded font-bold">{item.category}</span>
                      <span className={`px-2 py-0.5 rounded font-black ${item.feature_award === '簡報之星' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
                        {item.feature_award}{item.rank_award ? ` (${item.rank_award})` : ''}
                      </span>
                      <span className="font-black text-gray-900 text-sm">{item.school}【{item.team_name}】</span>
                      <span className="text-gray-600 font-bold">《{item.work_title}》</span>
                    </label>
                    <span className={`px-2.5 py-0.5 rounded-full font-black ${item.allSent ? 'bg-emerald-100 text-emerald-800' : item.anySent ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>
                      {item.allSent ? '🟢 全隊證書已寄' : item.anySent ? '🟡 部分已寄' : '⚪ 尚未寄證書'}
                    </span>
                  </div>

                  {/* 學生與指導教師個人燈號 + 單人補寄 */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pl-6">
                    <div className="bg-stone-50 p-2 rounded-lg space-y-1">
                      <div className="font-black text-gray-600 text-[11px]">參賽學生（個人專屬證書）</div>
                      {item.students.map(s => (
                        <div key={s.role} className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded border border-stone-200">
                          <div className="truncate">
                            <span className="font-bold text-gray-900">{s.name}</span>
                            {s.cls && <span className="text-gray-500 ml-1">({s.cls})</span>}
                            <span className={`ml-1.5 text-[11px] ${s.hasEmail ? 'text-gray-500' : 'text-amber-700 font-bold'}`}>
                              {s.hasEmail ? s.email : '⚠️ 無信箱(由老師代轉)'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={s.sent ? 'text-emerald-700 font-black' : 'text-gray-400 font-bold'}>
                              {s.sent ? '🟢已寄' : '⚪未寄'}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSingleMemberResend(item, s.role, `${s.name} 同學`)}
                              className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded font-bold cursor-pointer"
                            >
                              補寄
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-stone-50 p-2 rounded-lg space-y-1">
                      <div className="font-black text-gray-600 text-[11px]">指導教師（個人指導證書）</div>
                      {item.teachers.map(t => (
                        <div key={t.role} className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded border border-stone-200">
                          <div className="truncate">
                            <span className="font-bold text-gray-900">{t.name}</span>
                            <span className={`ml-1.5 text-[11px] ${t.hasEmail ? 'text-gray-500' : 'text-rose-600 font-bold'}`}>
                              {t.hasEmail ? t.email : '⚠️ 無信箱'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={t.sent ? 'text-emerald-700 font-black' : 'text-gray-400 font-bold'}>
                              {t.sent ? '🟢已寄' : '⚪未寄'}
                            </span>
                            {t.hasEmail && (
                              <button
                                type="button"
                                onClick={() => handleSingleMemberResend(item, t.role, `${t.name} 老師`)}
                                className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded font-bold cursor-pointer"
                              >
                                補寄
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 防呆預檢彈窗 (Dry Run) */}
      {dryRunModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="bg-emerald-900 text-white px-5 py-4 flex justify-between items-center">
              <h3 className="font-black text-base flex items-center">
                <span className="material-icons mr-2">fact_check</span>寄送前防呆預檢確認 (Dry Run)
              </h3>
              <button type="button" onClick={() => setDryRunModal(null)} className="text-emerald-200 hover:text-white font-black cursor-pointer">✕</button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-stone-50 p-3 rounded-xl border">
                  <div className="text-gray-500 font-bold">勾選獲獎隊伍</div>
                  <div className="text-xl font-black text-gray-900">{dryRunModal.teams.length} 隊</div>
                </div>
                <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                  <div className="text-emerald-700 font-bold">預計耗用寄信額度</div>
                  <div className="text-xl font-black text-emerald-900">約 {dryRunModal.estimatedEmails} 封</div>
                </div>
              </div>
              <ul className="text-xs text-gray-700 space-y-1.5 bg-gray-50 p-3.5 rounded-xl border">
                <li>• <b>有信箱學生直寄</b>：{dryRunModal.studentDirect} 位（各自收到 1 封含個人證書之信件）</li>
                <li>• <b>無信箱學生由老師代轉</b>：{dryRunModal.studentForward} 位（PDF 將改附給指導老師）</li>
                <li>• <b>指導教師</b>：{dryRunModal.teacherCount} 人次（{dryRunModal.mergeTeachers ? `已開啟合併，歸戶為 ${dryRunModal.uniqueTeachers} 封` : '一隊一封個別寄送'}）</li>
                <li>• <b>寄送模式</b>：{includeResultMail ? '同步夾帶成績公布與評語（每人僅收 1 封信）' : '僅單獨寄發電子證書 PDF'}</li>
              </ul>
              {dryRunModal.warnings.length > 0 && (
                <div className="bg-rose-50 border border-rose-300 text-rose-900 p-3 rounded-xl text-xs space-y-1">
                  <div className="font-black">⚠️ 注意事項：</div>
                  {dryRunModal.warnings.map((w, i) => <div key={i}>• {w}</div>)}
                </div>
              )}
            </div>
            <div className="bg-gray-50 px-5 py-3 flex justify-end gap-2 border-t">
              <button type="button" onClick={() => setDryRunModal(null)} className="px-4 py-2 bg-white border rounded-xl text-xs font-bold cursor-pointer">取消</button>
              <button type="button" onClick={executeBatchCertificates} className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black cursor-pointer">
                確認無誤，開始分批寄送
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 即時預覽 Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="bg-stone-900 text-white px-5 py-3.5 flex justify-between items-center">
              <h3 className="font-black text-sm">👁️ 信件即時套印預覽</h3>
              <button type="button" onClick={() => setShowPreviewModal(false)} className="text-stone-300 hover:text-white font-black cursor-pointer">✕ 關閉</button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 text-sm">
              <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-xs font-black text-amber-950">
                主旨：{renderLocalPreview(config[subjectKey])}
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-gray-800 bg-gray-50 p-4 rounded-xl border">
                {renderLocalPreview(config[bodyKey])}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
