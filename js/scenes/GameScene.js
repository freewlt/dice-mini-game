const Dice = require('../sprites/Dice')
const Button = require('../sprites/Button')
const SoundManager = require('../utils/SoundManager')

class GameScene {
  constructor(game) {
    this.game = game
    this.width = game.width
    this.height = game.height

    this.currentView = 'menu'
    this.gameMode = 'basic'
    this.diceValue = 1
    this.diceValue2 = 1   // 双骰子模式第二颗
    this.isRolling = false
    this.score = 0
    this.rollCount = 0

    this.dice  = new Dice(this.width / 2, this.height / 2 - 70)
    this.dice2 = new Dice(this.width / 2, this.height / 2 - 70)
    this.sound = new SoundManager()
    this.initButtons()

    this.tasks = {
      1: '唱一首歌',
      2: '做10个俯卧撑',
      3: '讲一个笑话',
      4: '模仿一种动物',
      5: '跳舞30秒',
      6: '请大家喝饮料'
    }

    this.achievements = [
      { id: 1, name: '幸运六',    desc: '投出10次6点',   icon: '🎲', progress: 0, target: 10,   unlocked: false },
      { id: 2, name: '骰子大师',  desc: '累计投掷1000次', icon: '👑', progress: 0, target: 1000, unlocked: false },
      { id: 3, name: '完美得分',  desc: '获得100分',      icon: '⭐', progress: 0, target: 100,  unlocked: false },
      { id: 4, name: '社交达人',  desc: '分享50次',       icon: '🎉', progress: 0, target: 50,   unlocked: false },
      { id: 5, name: '连胜王者',  desc: '赢得10场游戏',   icon: '🏆', progress: 0, target: 10,   unlocked: false }
    ]

    this.rankList = [
      { rank: 1, name: '玩家1', score: 9999, avatar: '🥇' },
      { rank: 2, name: '玩家2', score: 8888, avatar: '🥈' },
      { rank: 3, name: '玩家3', score: 7777, avatar: '🥉' }
    ]

    this.resultText = ''

    // ── 开放数据域（关系链排行榜）──
    this._openDataContext = wx.getOpenDataContext()
    this._sharedCanvas   = this._openDataContext.canvas

    this.bindEvents()
  }

  initButtons() {
    const btnWidth  = 200
    const btnHeight = 55
    const centerX   = this.width / 2
    const GREEN     = '#5CB85C'
    const TEAL      = '#20B2AA'

    // 菜单按钮：绿 / 青 交替，圆角风格
    this.menuButtons = [
      new Button(centerX - btnWidth/2, 150, btnWidth, btnHeight, '基础模式', GREEN, '#ffffff', 12),
      new Button(centerX - btnWidth/2, 220, btnWidth, btnHeight, '比大小',   TEAL,  '#ffffff', 12),
      new Button(centerX - btnWidth/2, 290, btnWidth, btnHeight, '任务模式', GREEN, '#ffffff', 12),
      new Button(centerX - btnWidth/2, 360, btnWidth, btnHeight, '真心话大冒险', TEAL, '#ffffff', 12),
      new Button(centerX - btnWidth/2, 430, btnWidth, btnHeight, '猜数字',   GREEN, '#ffffff', 12),
      new Button(centerX - btnWidth/2, 500, btnWidth, btnHeight, '双骰子',   TEAL,  '#ffffff', 12)
    ]

    // 底部导航栏配置
    this.navItems = [
      { key: 'menu', label: '首页', icon: '🏠' },
      { key: 'rank', label: '排行榜', icon: '🏆' },
      { key: 'achievement', label: '成就', icon: '🎖' },
      { key: 'profile', label: '我的', icon: '🎯' }
    ]
    this.currentNavIndex = 0

    this.rollButton  = new Button(centerX - 100, this.height - 180, 200, 55, '投掷骰子', GREEN, '#ffffff', 12)
    this.shareButton = new Button(centerX - 100, this.height - 110, 200, 50, '分享',     '#ffffff', GREEN, 12)
    this.backButton  = new Button(20, 20, 80, 40, '← 返回', GREEN, '#ffffff', 8)
  }

  bindEvents() {
    wx.onTouchStart((e) => {
      const touch = e.touches[0]
      this.handleTouch(touch.clientX, touch.clientY)
    })
  }

  handleTouch(x, y) {
    // 底部导航栏点击
    const navW = this.width / 4
    const navY = this.height - 60
    this.navItems.forEach((item, index) => {
      const btnX = index * navW
      if (x >= btnX && x <= btnX + navW && y >= navY && y <= navY + 60) {
        this.sound.play('click')
        this.currentNavIndex = index
        this.currentView = item.key
        if (item.key === 'rank') this._rankNeedsRefresh = true
      }
    })

    if (this.currentView === 'menu') {
      this.menuButtons.forEach((btn, index) => {
        if (btn.isPointInside(x, y)) {
          this.sound.play('click')
          const modes = ['basic', 'compare', 'task', 'truth', 'guess', 'double']
          this.gameMode = modes[index]
          this.currentView = 'game'
          this.resultText = ''
        }
      })
    }

    if (this.currentView === 'game') {
      if (this.backButton.isPointInside(x, y)) {
        this.sound.play('click')
        this.currentView = 'menu'
      }
      // 点击骰子本身也可以投掷
      if (this.dice.isPointInside(x, y))       this.rollDice()
      if (this.gameMode === 'double' && this.dice2.isPointInside(x, y)) this.rollDice()
      if (this.rollButton.isPointInside(x, y))  this.rollDice()
      if (this.shareButton.isPointInside(x, y)) this.shareResult()
    }
  }

  rollDice() {
    if (this.isRolling) return

    this.isRolling = true
    this.resultText = ''
    this.rollCount++
    this.sound.startRoll()

    let count = 0
    const interval = setInterval(() => {
      this.diceValue = Math.floor(Math.random() * 6) + 1
      this.dice.setValue(this.diceValue)
      if (this.gameMode === 'double') {
        this.diceValue2 = Math.floor(Math.random() * 6) + 1
        this.dice2.setValue(this.diceValue2)
      }
      count++
      if (count >= 15) {
        clearInterval(interval)
        this.isRolling = false
        this.sound.stopRoll()
        this.showResult()
        this.updateAchievements()
      }
    }, 80)
  }

  showResult() {
    switch (this.gameMode) {
      case 'task':
        this.resultText = '📋 任务：' + this.tasks[this.diceValue]
        break
      case 'truth':
        this.resultText = this.diceValue <= 3 ? '💬 真心话！' : '🔥 大冒险！'
        break
      case 'guess':
        this.resultText = '🔢 你投出了：' + this.diceValue
        break
      case 'compare':
        this.resultText = '⚔️ 点数：' + this.diceValue + '\n快让对手也投一次！'
        this.score += this.diceValue
        break
      case 'double': {
        const sum = this.diceValue + this.diceValue2
        const isDouble = this.diceValue === this.diceValue2
        this.resultText = (isDouble ? '✨ 对子！合计：' : '🎯 合计：') + sum
          + '\n骰1: ' + this.diceValue + '   骰2: ' + this.diceValue2
        this.score += sum
        if (isDouble) this.sound.play('double')
        break
      }
      case 'basic':
      default:
        this.resultText = '🎲 结果：' + this.diceValue + ' 分'
        this.score += this.diceValue
    }

    // 每次结算后将最高分写入关系链云存储
    this.uploadScore()
  }

  // 将当前最高分上传到微信关系链云存储
  uploadScore() {
    wx.setUserCloudStorage({
      KVDataList: [{ key: 'score', value: String(this.score) }]
    })
  }

  updateAchievements() {
    if (this.diceValue === 6) this.achievements[0].progress++
    this.achievements[1].progress = this.rollCount
    this.achievements[2].progress = this.score

    this.achievements.forEach(ach => {
      if (!ach.unlocked && ach.progress >= ach.target) {
        ach.unlocked = true
        this.sound.play('unlock')
        wx.showToast({ title: '成就解锁：' + ach.name, icon: 'none' })
      }
    })
  }

  shareResult() {
    const total = this.gameMode === 'double'
      ? (this.diceValue + this.diceValue2) : this.diceValue
    this.sound.play('share')
    wx.shareAppMessage({
      title: '我投出了 ' + total + '！你能超过我吗？',
      imageUrl: 'images/share_cover.jpg'
    })
    this.achievements[3].progress++
  }

  // ── 工具：圆角矩形 ──────────────────────────────────
  drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.arcTo(x + w, y,     x + w, y + r,     r)
    ctx.lineTo(x + w, y + h - r)
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
    ctx.lineTo(x + r, y + h)
    ctx.arcTo(x,     y + h, x,     y + h - r, r)
    ctx.lineTo(x, y + r)
    ctx.arcTo(x,     y,     x + r, y,         r)
    ctx.closePath()
  }

  update() {
    // 更新骰子动画
    this.dice.update()
    if (this.dice2) {
      this.dice2.update()
    }
  }

  // ── 主渲染 ──────────────────────────────────────────
  render(ctx) {
    // 绿色渐变背景
    const grad = ctx.createLinearGradient(0, 0, 0, this.height)
    grad.addColorStop(0, '#F0FFF4')
    grad.addColorStop(1, '#E8F5E9')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, this.width, this.height)

    switch (this.currentView) {
      case 'menu':        this.renderMenu(ctx);        break
      case 'game':        this.renderGame(ctx);        break
      case 'rank':        this.renderRank(ctx);        break
      case 'achievement': this.renderAchievement(ctx); break
      case 'profile':     this.renderProfile(ctx);     break
    }

    this.renderNavBar(ctx)
  }

  // ── 菜单页 ──────────────────────────────────────────
  renderMenu(ctx) {
    // 标题
    ctx.fillStyle = '#5CB85C'
    ctx.font = 'bold 36px Arial'
    ctx.textAlign = 'center'
    ctx.fillText('萌骰乐', this.width / 2, 80)

    this.menuButtons.forEach(btn => btn.render(ctx))
  }

  // ── 游戏页 ──────────────────────────────────────────
  renderGame(ctx) {
    this.backButton.render(ctx)

    // 模式配置（全部绿色系）
    const MODE = {
      basic:   { name: '🎲 基础模式',    color: '#4CAF50', bg: '#F0FFF4', hint: '投骰子累积得分' },
      compare: { name: '⚔️ 比大小',      color: '#1ABC9C', bg: '#E8F8F5', hint: '与对手比较点数大小' },
      task:    { name: '📋 任务模式',    color: '#4CAF50', bg: '#F0FFF4', hint: '完成骰子指定任务' },
      truth:   { name: '💬 真心话大冒险', color: '#1ABC9C', bg: '#E8F8F5', hint: '1-3真心话 / 4-6大冒险' },
      guess:   { name: '🔢 猜数字',      color: '#4CAF50', bg: '#F0FFF4', hint: '猜猜骰子会出几' },
      double:  { name: '🎯 双骰子',      color: '#1ABC9C', bg: '#E8F8F5', hint: '两颗骰子 · 对子有奖励' }
    }
    const cfg = MODE[this.gameMode] || MODE.basic

    // 顶部色带
    ctx.fillStyle = cfg.bg
    ctx.fillRect(0, 0, this.width, 115)

    ctx.fillStyle = cfg.color
    ctx.font = 'bold 24px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(cfg.name, this.width / 2, 65)

    ctx.fillStyle = '#888'
    ctx.font = '13px Arial'
    ctx.fillText(cfg.hint, this.width / 2, 90)

    // 彩色分隔线
    ctx.strokeStyle = cfg.color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(30, 110)
    ctx.lineTo(this.width - 30, 110)
    ctx.stroke()

    // 骰子
    if (this.gameMode === 'double') {
      this.dice.x  = this.width / 2 - 80;  this.dice.y  = this.height / 2 - 70
      this.dice2.x = this.width / 2 + 80;  this.dice2.y = this.height / 2 - 70
      this.dice.render(ctx)
      this.dice2.render(ctx)
    } else {
      this.dice.x = this.width / 2;  this.dice.y = this.height / 2 - 70
      this.dice.render(ctx)
    }

    // 结果文字
    if (this.resultText) {
      ctx.fillStyle = cfg.color
      ctx.font = 'bold 20px Arial'
      ctx.textAlign = 'center'
      this.resultText.split('\n').forEach((line, i) => {
        ctx.fillText(line, this.width / 2, this.height / 2 + 90 + i * 28)
      })
    }

    // 得分栏（圆角白卡 + 绿边框）
    ctx.fillStyle = '#ffffff'
    this.drawRoundRect(ctx, 40, this.height - 265, this.width - 80, 38, 19)
    ctx.fill()
    ctx.strokeStyle = cfg.color
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#555'
    ctx.font = '15px Arial'
    ctx.textAlign = 'center'
    ctx.fillText('得分 ' + this.score + '  |  投掷 ' + this.rollCount + ' 次', this.width / 2, this.height - 240)

    // 按钮
    this.rollButton.text = this.isRolling ? '投掷中…' : '🎲 投掷骰子'
    this.rollButton.render(ctx)
    this.shareButton.render(ctx)
  }

  // ── 排行榜 ──────────────────────────────────────────
  renderRank(ctx) {
    // 通知开放数据域绘制（每次切换到排行榜页时触发）
    if (this._rankNeedsRefresh) {
      this._rankNeedsRefresh = false
      this._openDataContext.postMessage({
        type:   'renderRank',
        width:  this.width,
        height: this.height   // 减去底部导航高度
      })
    }

    // 将 sharedCanvas 贴到主 canvas 上（开放数据域已在 sharedCanvas 绘制好内容）
    ctx.drawImage(this._sharedCanvas, 0, 0, this.width, this.height - 60)
  }

  // ── 成就页 ──────────────────────────────────────────
  renderAchievement(ctx) {
    // 标题
    ctx.fillStyle = '#5CB85C'
    ctx.font = 'bold 32px Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('🎖成就系统', this.width / 2, 60)

    // 分隔线
    ctx.strokeStyle = '#e8e8e8'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(16, 78)
    ctx.lineTo(this.width - 16, 88)
    ctx.stroke()

    this.achievements.slice(0, 4).forEach((ach, index) => {
      const y = 96 + index * 88

      // 背景：已解锁浅绿，未解锁白色
      ctx.fillStyle = ach.unlocked ? '#E8F5E9' : '#ffffff'
      this.drawRoundRect(ctx, 20, y, this.width - 40, 76, 12)
      ctx.fill()
      ctx.strokeStyle = ach.unlocked ? '#4CAF50' : '#ddd'
      ctx.lineWidth = ach.unlocked ? 2 : 1
      ctx.stroke()

      // 图标
      ctx.font = '26px Arial'
      ctx.textAlign = 'left'
      ctx.fillText(ach.icon, 35, y + 46)

      // 名称
      ctx.fillStyle = '#333'
      ctx.font = 'bold 16px Arial'
      ctx.fillText(ach.name, 75, y + 32)

      // 描述
      ctx.fillStyle = '#888'
      ctx.font = '13px Arial'
      ctx.fillText(ach.desc, 75, y + 52)

      // 进度 / 已解锁
      ctx.textAlign = 'right'
      if (!ach.unlocked) {
        ctx.fillStyle = '#aaa'
        ctx.font = '13px Arial'
        ctx.fillText(ach.progress + ' / ' + ach.target, this.width - 35, y + 42)
      } else {
        ctx.fillStyle = '#4CAF50'
        ctx.font = 'bold 14px Arial'
        ctx.fillText('✅ 已解锁', this.width - 35, y + 42)
      }
    })
  }

  // ── 个人中心 ────────────────────────────────────────
  renderProfile(ctx) {
    // 标题
    ctx.fillStyle = '#5CB85C'
    ctx.font = 'bold 32px Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('🎯 个人中心', this.width / 2, 60)

    // 分隔线
    ctx.strokeStyle = '#e8e8e8'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(16, 78)
    ctx.lineTo(this.width - 16, 88)
    ctx.stroke()

    const stats = [
      { label: '总投掷次数', value: this.rollCount,                                           color: '#5CB85C' },
      { label: '总积分',     value: this.score,                                               color: '#20B2AA' },
      { label: '已解锁成就', value: this.achievements.filter(a => a.unlocked).length + ' 个', color: '#5CB85C' }
    ]

    stats.forEach((stat, index) => {
      const y = 96 + index * 85

      ctx.fillStyle = '#ffffff'
      this.drawRoundRect(ctx, 40, y, this.width - 80, 62, 12)
      ctx.fill()
      ctx.strokeStyle = stat.color
      ctx.lineWidth = 1.5
      ctx.stroke()

      ctx.fillStyle = stat.color
      ctx.font = 'bold 26px Arial'
      ctx.textAlign = 'center'
      ctx.fillText(stat.value.toString(), this.width / 2, y + 28)

      ctx.fillStyle = '#999'
      ctx.font = '13px Arial'
      ctx.fillText(stat.label, this.width / 2, y + 50)
    })
  }

  // ── 底部导航栏 ──────────────────────────────────────
  renderNavBar(ctx) {
    const navH = 55
    const navY = this.height - navH
    const navW = this.width / 4
    const GREEN = '#5CB85C'
    const GRAY = '#999999'

    // 导航栏背景 - 白色带顶部阴影线
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, navY, this.width, navH)

    // 顶部细线阴影
    ctx.strokeStyle = '#e8e8e8'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, navY)
    ctx.lineTo(this.width, navY)
    ctx.stroke()

    // 渲染每个导航项
    this.navItems.forEach((item, index) => {
      const x = index * navW
      const isActive = index === this.currentNavIndex
      const centerX = x + navW / 2
      const centerY = navY + navH / 2

      // 图标 - 使用emoji
      ctx.font = '22px Arial'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = isActive ? GREEN : GRAY
      ctx.fillText(item.icon, centerX, centerY - 8)

      // 文字
      ctx.font = '12px Arial'
      ctx.fillStyle = isActive ? GREEN : GRAY
      ctx.fillText(item.label, centerX, centerY + 14)
    })
  }
}

module.exports = GameScene
