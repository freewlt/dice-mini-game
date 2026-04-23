/**
 * 开放数据域 openDataContext/index.js
 *
 * 运行在独立 JS 沙箱中，只能访问：
 *   - wx.getFriendCloudStorage / wx.getGroupCloudStorage
 *   - wx.getUserCloudStorage
 *   - sharedCanvas（由主域传入）
 *
 * 主域通过 wx.getOpenDataContext().postMessage({ type: 'render', width, height })
 * 触发本文件重新查询并绘制排行榜到 sharedCanvas。
 */

const KEY = 'score'          // 与主域 wx.setUserCloudStorage 保持一致

// sharedCanvas 由微信运行时注入
const canvas = wx.getSharedCanvas()
const ctx    = canvas.getContext('2d')

// 颜色常量
const GREEN      = '#4CAF50'
const TEAL       = '#1ABC9C'
const TEXT_DARK  = '#333333'
const TEXT_GRAY  = '#999999'
const MEDAL      = ['🥇', '🥈', '🥉']

/** 圆角矩形 */
function roundRect(x, y, w, h, r) {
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

/** 绘制单条排行记录 */
function drawRow(player, index, canvasW) {
  const y       = 105 + index * 88
  const rowH    = 76
  const padding = 16

  // 卡片背景
  ctx.fillStyle = player.isSelf ? '#F0FFF4' : '#ffffff'
  roundRect(padding, y, canvasW - padding * 2, rowH, 12)
  ctx.fill()
  ctx.strokeStyle = player.isSelf ? GREEN : (index === 0 ? GREEN : TEAL)
  ctx.lineWidth   = player.isSelf ? 2.5 : (index === 0 ? 2 : 1.2)
  ctx.stroke()

  // 名次勋章 / 数字
  ctx.font      = '26px Arial'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  if (index < 3) {
    ctx.fillText(MEDAL[index], padding + 8, y + rowH / 2)
  } else {
    ctx.fillStyle = TEXT_GRAY
    ctx.font      = 'bold 18px Arial'
    ctx.fillText(index + 1, padding + 10, y + rowH / 2)
  }

  // 头像（圆形裁切）
  const avatarX = padding + 46
  const avatarY = y + rowH / 2
  const avatarR = 22
  if (player.avatarUrl) {
    try {
      const img = canvas.createImage()
      img.src   = player.avatarUrl
      ctx.save()
      ctx.beginPath()
      ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(img, avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2)
      ctx.restore()
      // 头像边框
      ctx.strokeStyle = index === 0 ? GREEN : '#dddddd'
      ctx.lineWidth   = 1.5
      ctx.beginPath()
      ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2)
      ctx.stroke()
    } catch (e) {
      drawDefaultAvatar(avatarX, avatarY, avatarR, index)
    }
  } else {
    drawDefaultAvatar(avatarX, avatarY, avatarR, index)
  }

  // 昵称（自己加"(我)"标记）
  ctx.fillStyle    = TEXT_DARK
  ctx.font         = 'bold 16px Arial'
  ctx.textAlign    = 'left'
  ctx.textBaseline = 'middle'
  const nickX = avatarX + avatarR + 10
  const label = player.isSelf ? (player.nickname + ' (我)') : (player.nickname || '微信用户')
  ctx.fillText(label, nickX, y + rowH / 2 - 10)

  // "分数"标签
  ctx.fillStyle = TEXT_GRAY
  ctx.font      = '12px Arial'
  ctx.fillText('最高得分', nickX, y + rowH / 2 + 12)

  // 分数
  ctx.fillStyle    = index === 0 ? GREEN : TEAL
  ctx.font         = 'bold 20px Arial'
  ctx.textAlign    = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(player.score + ' 分', canvasW - padding - 8, y + rowH / 2)
}

function drawDefaultAvatar(cx, cy, r, index) {
  ctx.fillStyle = index === 0 ? '#E8F5E9' : '#F0FFFE'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.font         = '20px Arial'
  ctx.textAlign    = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('🎲', cx, cy)
}

/** 绘制"加载中"占位 */
function drawLoading(canvasW, canvasH) {
  ctx.clearRect(0, 0, canvasW, canvasH)
  ctx.fillStyle    = TEXT_GRAY
  ctx.font         = '15px Arial'
  ctx.textAlign    = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('排行榜加载中…', canvasW / 2, canvasH / 2)
}

/** 绘制"暂无数据" */
function drawEmpty(canvasW, canvasH) {
  ctx.clearRect(0, 0, canvasW, canvasH)
  ctx.font         = '32px Arial'
  ctx.textAlign    = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('🎲', canvasW / 2, canvasH / 2 - 30)
  ctx.fillStyle = TEXT_GRAY
  ctx.font      = '14px Arial'
  ctx.fillText('快来成为第一名吧！', canvasW / 2, canvasH / 2 + 15)
}

/** 主绘制流程 */
function render(canvasW, canvasH) {
  drawLoading(canvasW, canvasH)

  // 并行拉取：自己的分数 + 好友分数，合并去重后排序
  let selfData   = null
  let friendData = null
  let done       = 0

  function tryMerge() {
    done++
    if (done < 2) return

    // 解析自己
    const selfEntry = selfData ? parseSelf(selfData) : null

    // 解析好友
    const friendList = (friendData || []).map(u => {
      let score = 0
      try {
        const kv = u.KVDataList.find(k => k.key === KEY)
        score = kv ? JSON.parse(kv.value) : 0
      } catch (e) {}
      return { nickname: u.nickname, avatarUrl: u.avatarUrl, score, isSelf: false }
    })

    // 合并：若好友列表里已有自己（openId 相同，微信有时会包含），则不重复添加
    const list = selfEntry
      ? [selfEntry, ...friendList.filter(f => f.nickname !== selfEntry.nickname)]
      : friendList

    const sorted = list.sort((a, b) => b.score - a.score).slice(0, 10)

    ctx.clearRect(0, 0, canvasW, canvasH)

    if (sorted.length === 0) {
      drawEmpty(canvasW, canvasH)
      return
    }

    // 标题
    ctx.fillStyle    = GREEN
    ctx.font         = 'bold 32px Arial'
    ctx.textAlign    = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('🏆 好友排行榜', canvasW / 2, 65)

    // 分隔线
    ctx.strokeStyle = '#e8e8e8'
    ctx.lineWidth   = 1
    ctx.beginPath()
    ctx.moveTo(16, 90)
    ctx.lineTo(canvasW - 16, 90)
    ctx.stroke()

    sorted.forEach((player, i) => drawRow(player, i, canvasW))
  }

  // 拉取自己的分数
  wx.getUserCloudStorage({
    keyList: [KEY],
    success(res) {
      selfData = res.KVDataList || []
      tryMerge()
    },
    fail() {
      selfData = []
      tryMerge()
    }
  })

  // 拉取好友分数
  wx.getFriendCloudStorage({
    keyList: [KEY],
    success(res) {
      friendData = res.data || []
      tryMerge()
    },
    fail() {
      friendData = []
      tryMerge()
    }
  })
}

function parseSelf(kvList) {
  let score = 0
  try {
    const kv = kvList.find(k => k.key === KEY)
    score = kv ? JSON.parse(kv.value) : 0
  } catch (e) {}
  // 开放数据域拿不到自己的头像和昵称，用占位
  return { nickname: '我', avatarUrl: null, score, isSelf: true }
}

// 监听主域消息
wx.onMessage(data => {
  if (data.type === 'renderRank') {
    render(data.width, data.height)
  }
})
