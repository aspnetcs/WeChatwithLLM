const app = getApp();

Page({
  data: {
    captchaId: '',
    bgImage: '',          // 背景图base64
    puzzleImage: '',      // 拼图块base64
    bgWidth: 310,         // 后端图片宽度（px）
    bgHeight: 155,        // 后端图片高度（px）
    pieceWidth: 50,       // 拼图宽度（px）
    pieceHeight: 50,      // 拼图高度（px）
    pieceTop: 120,        // 拼图y坐标（px）
    pieceLeft: 0,         // 拼图当前x坐标（px）
    targetX: 0,           // 正确位置（px），从后端获取但隐藏，仅用于验证
    loading: false,
    verifying: false,
    dragFinished: false,  // 是否完成拖动（用于启用确认按钮）
    resultMessage: '',
    resultSuccess: false,
    touchStartX: 0,       // 触摸起始x坐标（屏幕）
    initialLeft: 0,       // 触摸开始时pieceLeft的值
    bgRect: null,         // 背景图在屏幕上的位置信息
  },

  onLoad() {
    this.refreshCaptcha();
  },

  // 刷新验证码
  refreshCaptcha() {
    this.setData({ loading: true, resultMessage: '', dragFinished: false });
    wx.request({
      url: 'http://192.168.1.90:59179/api/captcha/generate', // 替换为你的后端地址
      method: 'GET',
      success: (res) => {
        if (res.statusCode === 200) {
          const data = res.data;
          this.setData({
            captchaId: data.captchaId,
            bgImage: data.image,
            puzzleImage: data.puzzlePiece,
            targetX: data.targetX,   // 实际生产环境建议隐藏，此处用于验证
            pieceLeft: data.x,        // 初始x（后端返回0）
            pieceTop: data.y,         // 固定120
            pieceWidth: data.width,
            pieceHeight: data.height,
            loading: false,
          });
        } else {
          wx.showToast({ title: '获取验证码失败', icon: 'none' });
          this.setData({ loading: false });
        }
      },
      fail: (err) => {
        wx.showToast({ title: '网络错误', icon: 'none' });
        this.setData({ loading: false });
      }
    });
  },

  // 背景图加载完成，获取其在屏幕上的位置
  onBgLoaded(e) {
    const query = wx.createSelectorQuery().in(this);
    query.select('.background').boundingClientRect(rect => {
      if (rect) {
        this.data.bgRect = rect;
      }
    }).exec();
  },

  // 触摸开始
  onTouchStart(e) {
    if (this.data.verifying) return;
    const touch = e.touches[0];
    this.setData({
      touchStartX: touch.clientX,
      initialLeft: this.data.pieceLeft,
      dragFinished: false,
    });
  },

  // 触摸移动
  onTouchMove(e) {
    if (this.data.verifying || !this.data.bgRect) return;
    const touch = e.touches[0];
    const deltaX = touch.clientX - this.data.touchStartX;
    let newLeft = this.data.initialLeft + deltaX;
    // 限制拼图块不超出背景图范围
    const maxLeft = this.data.bgWidth - this.data.pieceWidth;
    newLeft = Math.max(0, Math.min(newLeft, maxLeft));
    this.setData({ pieceLeft: newLeft });
  },

  // 触摸结束
  onTouchEnd() {
    // 标记拖动完成，启用确认按钮
    this.setData({ dragFinished: true });
  },

  // 手动验证（也可在拖动结束后自动验证，这里保留按钮方式）
  manualVerify() {
    if (!this.data.dragFinished || this.data.verifying) return;
    this.setData({ verifying: true, resultMessage: '' });
    wx.request({
      url: 'http://192.168.1.90:59179/api/captcha/verify',
      method: 'POST',
      data: {
        captchaId: this.data.captchaId,
        position: this.data.pieceLeft,
      },
      success: (res) => {
        if (res.data.success) {
          this.setData({
            resultMessage: '验证成功',
            resultSuccess: true,
          });
          // 验证成功后跳转到登录页
          setTimeout(() => {
            wx.redirectTo({ url: '/pages/login/login' });
          }, 100);
          // 可触发后续操作，如返回上一页或登录成功
        } else {
          this.setData({
            resultMessage: '验证失败，请重试',
            resultSuccess: false,
          });
          // 失败后可自动刷新验证码（可选）
          // this.refreshCaptcha();
        }
      },
      fail: (err) => {
        this.setData({
          resultMessage: '网络错误，请重试',
          resultSuccess: false,
        });
      },
      complete: () => {
        this.setData({ verifying: false, dragFinished: false });
      }
    });
  },
});