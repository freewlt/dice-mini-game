/**
 * SoundManager —— 微信小游戏音效管理
 *
 * 音频文件放在 /audio/ 目录，需要自行准备以下文件：
 *   audio/roll.mp3      —— 骰子滚动音（循环，约 1s）
 *   audio/land.mp3      —— 骰子落地音
 *   audio/unlock.mp3    —— 成就解锁音
 *   audio/share.mp3     —— 分享点击音
 *   audio/click.mp3     —— 普通按钮点击音
 *   audio/double.mp3    —— 对子特效音（双骰子模式）
 *
 * 如果文件不存在，播放会静默失败，不影响游戏逻辑。
 */
class SoundManager {
  constructor() {
    this.enabled = true   // 全局开关，可在设置页关闭

    // 预加载所有音效
    this._audios = {}
    const files = ['roll', 'land', 'unlock', 'share', 'click', 'double']
    files.forEach(name => {
      const audio = wx.createInnerAudioContext()
      audio.src = `audio/${name}.wav`
      audio.volume = 1
      this._audios[name] = audio
    })

    // 骰子滚动音单独设置循环
    this._audios.roll.loop = true
    this._audios.roll.volume = 0.6
  }

  // 播放一次性音效
  play(name) {
    if (!this.enabled) return
    const audio = this._audios[name]
    if (!audio) return
    try {
      audio.stop()
      audio.play()
    } catch (e) {}
  }

  // 开始骰子滚动音（循环）
  startRoll() {
    if (!this.enabled) return
    try {
      this._audios.roll.seek(0)
      this._audios.roll.play()
    } catch (e) {}
  }

  // 停止骰子滚动音，播放落地音
  stopRoll() {
    try {
      this._audios.roll.stop()
    } catch (e) {}
    this.play('land')
  }

  // 销毁所有音频（页面卸载时调用）
  destroy() {
    Object.values(this._audios).forEach(a => {
      try { a.destroy() } catch (e) {}
    })
  }
}

module.exports = SoundManager
