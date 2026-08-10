// app.js
App({
  onLaunch() {
    try {
      const theme = wx.getStorageSync('career_assessment_theme');
      if (!theme) {
        const systemInfo = wx.getSystemInfoSync();
        const isDark = systemInfo.theme === 'dark';
        wx.setStorageSync('career_assessment_theme', isDark ? 'dark' : 'light');
      }
    } catch (e) {
      console.error('init theme error', e);
    }
  },
  globalData: {
    version: '1.0.0'
  }
});
