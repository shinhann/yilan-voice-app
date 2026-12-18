/**
 * 簡報達人評分系統 - API 服務層 (js/api.js)
 * 負責與 Google Apps Script (GAS) 後端 Web App 異步通訊
 */

window.ApiService = {
  /**
   * 發送 POST 請求至 GAS API
   */
  async request(action, payload = {}) {
    const apiUrl = window.APP_CONFIG.API_URL;
    const apiKey = window.APP_CONFIG.API_KEY;

    const requestBody = {
      action: action,
      API_Key: apiKey,
      year: window.APP_CONFIG.CURRENT_YEAR,
      competition_year: window.APP_CONFIG.CURRENT_YEAR,
      ...payload
    };

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8' // GAS 建議跨域寫法
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`HTTP 錯誤: ${response.status}`);
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error(`[API Error] Action: ${action}`, error);
      return {
        status: 'error',
        message: error.message || '連線伺服器失敗，請檢查網路狀態。',
        data: null
      };
    }
  },

  // 1. 登入
  async login(userType, id, password) {
    return this.request('login', {
      user_type: userType,
      id: id,
      password: password
    });
  },

  // 2. 取得評審選單清單
  async getJudgeList() {
    return this.request('getJudgeList');
  },

  // 3. 取得系統與年度設定
  async getSystemConfig(year) {
    return this.request('getSystemConfig', { year: year || window.APP_CONFIG.CURRENT_YEAR });
  },

  // 4. 儲存系統設定
  async saveSystemConfig(configData) {
    return this.request('saveSystemConfig', configData);
  },

  // 5. 取得所有隊伍名單 (支援按年度)
  async getAllTeams(year) {
    return this.request('getAllTeams', { year: year || window.APP_CONFIG.CURRENT_YEAR });
  },

  // 6. 儲存單一隊伍
  async saveTeam(teamData) {
    return this.request('saveTeam', { team: teamData });
  },

  // 7. SheetJS 批次匯入隊伍名單
  async importTeams(teamsArray) {
    return this.request('importTeams', { teams: teamsArray });
  },

  // 8. 取得所有評審名單 (管理端)
  async getAllJudges(year) {
    return this.request('getAllJudges', { year: year || window.APP_CONFIG.CURRENT_YEAR });
  },

  // 9. 儲存評審名單
  async saveJudge(judgeData) {
    return this.request('saveJudge', { judge: judgeData });
  },

  // 10. 刪除評審
  async deleteJudge(judgeCode, year) {
    return this.request('deleteJudge', {
      judge_code: judgeCode,
      competition_year: year || window.APP_CONFIG.CURRENT_YEAR
    });
  },

  // 11. 取得特定評審已評分紀錄
  async getJudgeScores(judgeCode, year) {
    return this.request('getJudgeScores', {
      judge_code: judgeCode,
      year: year || window.APP_CONFIG.CURRENT_YEAR
    });
  },

  // 12. 提交評分數據
  async submitScore(scoreData) {
    return this.request('submitScore', scoreData);
  },

  // 12b. 產生並取得格式化 Google 試算表評分表連結
  async exportJudgeSheet(payloadData) {
    return this.request('exportJudgeSheet', payloadData);
  },

  // 12c. 取得後台共識會議成績彙整完整資料 (Teams + Judges + Scores + Final_Results + Config)
  async getAdminResults(year) {
    return this.request('getAdminResults', { year: year || window.APP_CONFIG.CURRENT_YEAR });
  },

  // 12d. 儲存共識會議決審得獎結果至 Final_Results
  async saveFinalResults(resultsArray, category, year) {
    return this.request('saveFinalResults', {
      year: year || window.APP_CONFIG.CURRENT_YEAR,
      category: category || '',
      results: resultsArray
    });
  },

  // 12e. 產生並取得組別共識會議「評分總表」獨立 Google 試算表連結
  async exportGroupSummarySheet(payloadData) {
    return this.request('exportGroupSummarySheet', payloadData);
  },

  // 13. 系統完整性一鍵診斷
  async checkSystemHealth(year) {
    return this.request('checkSystemHealth', { year: year || window.APP_CONFIG.CURRENT_YEAR });
  },

  // 14. 建立時間點快照
  async createSnapshot(note) {
    return this.request('createSnapshot', { note: note || '管理員手動快照' });
  },

  // 15. 打包下載本機備份
  async exportBackup(year) {
    return this.request('exportBackup', { year: year || window.APP_CONFIG.CURRENT_YEAR });
  },

  // 16. 寄送單封測試信 (預覽套印與公用信箱別名測試)
  async sendTestEmail(payloadData) {
    return this.request('sendTestEmail', payloadData);
  },

  // 17. 批次或單隊發送正式通知信 (confirm: 正式參賽 / remind: 補件提醒 / result: 成績評語)
  async sendTeamEmails(payloadData) {
    return this.request('sendTeamEmails', payloadData);
  },

  // 18. 讀取 Google Drive 資料夾清單 (供系統設定選取報表存放目錄)
  async getDriveFolders(parentId, currentFolderId) {
    return this.request('getDriveFolders', {
      parent_id: parentId || '',
      current_folder_id: currentFolderId || ''
    });
  },

  // 19. 於 Google Drive 建立新資料夾
  async createDriveFolder(folderName, parentId) {
    return this.request('createDriveFolder', {
      folder_name: folderName,
      parent_id: parentId || ''
    });
  },

  // 20. 讀取指定資料夾內的圖片清單 (供信件內文附圖選擇)
  async getDriveImages(folderId) {
    return this.request('getDriveImages', {
      folder_id: folderId || ''
    });
  },

  // 21. 測試產生 1 張電子證書 PDF 並寄送至測試信箱
  async testCertificate(payloadData) {
    return this.request('testCertificate', payloadData);
  },

  // 22. 批次或單人產生並寄送個人電子證書 PDF
  async sendCertificates(payloadData) {
    return this.request('sendCertificates', payloadData);
  }
};
