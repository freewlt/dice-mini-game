// WeChat Mini Game Adapter
const systemInfo = wx.getSystemInfoSync()

const window = {
  innerWidth: systemInfo.windowWidth,
  innerHeight: systemInfo.windowHeight,
  devicePixelRatio: systemInfo.pixelRatio
}

const document = {
  createElement() {
    return wx.createCanvas()
  }
}

module.exports = { window, document }