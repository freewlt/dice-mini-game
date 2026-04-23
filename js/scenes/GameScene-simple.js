const Dice = require('../sprites/Dice')
const Button = require('../sprites/Button')

class GameScene {
  constructor(game) {
    this.game = game
    this.width = game.width
    this.height = game.height
    this.dice = new Dice(this.width / 2, this.height / 2)
    this.rollButton = new Button(this.width / 2 - 100, this.height - 100, 200, 60, 'Roll Dice', '#4CAF50')
    this.isRolling = false
    this.diceValue = 1
    
    wx.onTouchStart((e) => {
      const touch = e.touches[0]
      if (this.rollButton.isPointInside(touch.clientX, touch.clientY)) {
        this.rollDice()
      }
    })
  }
  
  rollDice() {
    if (this.isRolling) return
    this.isRolling = true
    
    let count = 0
    const interval = setInterval(() => {
      this.diceValue = Math.floor(Math.random() * 6) + 1
      this.dice.setValue(this.diceValue)
      count++
      
      if (count >= 10) {
        clearInterval(interval)
        this.isRolling = false
      }
    }, 100)
  }
  
  update() {}
  
  render(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height)
    gradient.addColorStop(0, '#F0FFF4')
    gradient.addColorStop(1, '#E8F5E9')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, this.width, this.height)
    
    ctx.fillStyle = '#4CAF50'
    ctx.font = 'bold 36px Arial'
    ctx.textAlign = 'center'
    ctx.fillText('🎲 Dice Game', this.width / 2, 100)
    
    this.dice.render(ctx)
    
    this.rollButton.text = this.isRolling ? 'Rolling...' : 'Roll Dice'
    this.rollButton.render(ctx)
  }
}

module.exports = GameScene