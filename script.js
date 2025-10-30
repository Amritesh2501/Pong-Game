// --- Amritesh Pong Game: Boxed Environment, Power Direction, Score Tracking, Level/Win Logic, UI Fixes ---

const canvas = document.getElementById('pong');
const ctx = canvas.getContext('2d');

// ========== BOX ENVIRONMENT CONFIG ==========
const BOX_MARGIN_RATIO = 0.04;
let GAME_BOX = {x:0, y:0, w:0, h:0};
function resizeCanvas() {
    canvas.style.position = "fixed";
    canvas.style.left = "0";
    canvas.style.top = "0";
    canvas.style.width = "100vw";
    canvas.style.height = "100vh";
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    updateGameBox();
}
function updateGameBox() {
    let margin = Math.min(canvas.width, canvas.height) * BOX_MARGIN_RATIO;
    GAME_BOX.x = margin;
    GAME_BOX.y = margin;
    GAME_BOX.w = canvas.width - margin * 2;
    GAME_BOX.h = canvas.height - margin * 2;
}
resizeCanvas();
window.addEventListener('resize', () => {
    resizeCanvas();
    scaleGame();
    if (gameState === "soloBreakout") initBlocks();
});

let gameState = "menu";
let menuOptions = ["Play vs AI", "Play vs Player", "Solo Breakout", "Settings"];
let selectedMenu = 0;
let aiControlOptions = ["Play with Mouse/Touch", "Play with Keyboard", "Back"];
let selectedAIControl = 0;
let playAIMode = "mouse";
let settingsOptions = ["Controls", "Audio", "Back"];
let selectedSettings = 0;
let showControls = false;
let showAudio = false;

// Game variables
let PADDLE_WIDTH, PADDLE_HEIGHT, BALL_RADIUS, PLAYER_X, AI_X, AI_SPEED, BALL_SPEED;
let playerY, aiY, player2Y;
let playerScore = 0, aiScore = 0, level = 1;
let balls = [];
let powers = [];
let fireballActive = false;
let lastScorer = null;
const SCORE_LIMIT = 10;
let showWinPopup = false;
let winner = "";
let popupBtnSelected = 0;

// Solo breakout paddle
let breakoutPaddleWidth, breakoutPaddleHeight, breakoutPaddleX, breakoutPaddleY;

// Breakout
let blocks = [];
let BLOCK_ROWS = 5, BLOCK_COLS = 8;
let blockWidth, blockHeight;

// Powers
const powerTypes = [
    { type: "paddle+", emoji: "🔵", color: "#3cf" },
    { type: "ball+", emoji: "⚡", color: "#f93" },
    { type: "multi", emoji: "🔴", color: "#9f3" },
    { type: "fireball", emoji: "🔥", color: "#f33" }
];

function scale(val) {
    return val * (GAME_BOX.h / 720);
}
function scaleGame() {
    PADDLE_WIDTH = scale(12);
    PADDLE_HEIGHT = scale(90);
    BALL_RADIUS = scale(10);
    BALL_SPEED = scale(3) + (gameState === "soloBreakout" ? (level-1)*0.1 : 0);
    AI_SPEED = scale(3) + (gameState === "soloBreakout" ? (level-1)*0.1 : 0);
    PLAYER_X = GAME_BOX.x + scale(20);
    AI_X = GAME_BOX.x + GAME_BOX.w - scale(20) - PADDLE_WIDTH;
    blockWidth = (GAME_BOX.w - scale(40)) / BLOCK_COLS;
    blockHeight = scale(30);
    playerY = GAME_BOX.y + (GAME_BOX.h - PADDLE_HEIGHT) / 2;
    aiY = GAME_BOX.y + (GAME_BOX.h - PADDLE_HEIGHT) / 2;
    player2Y = GAME_BOX.y + (GAME_BOX.h - PADDLE_HEIGHT) / 2;
    breakoutPaddleWidth = scale(120);
    breakoutPaddleHeight = scale(15);
    breakoutPaddleX = GAME_BOX.x + (GAME_BOX.w - breakoutPaddleWidth) / 2;
    breakoutPaddleY = GAME_BOX.y + GAME_BOX.h - breakoutPaddleHeight - scale(16);
}
scaleGame();

function newBall(fireball = false, startPos = null) {
    if (gameState === "soloBreakout") {
        let angle = Math.PI * (0.75 + 0.5 * Math.random() * 0.5);
        let speed = BALL_SPEED * 1.2;
        return {
            x: breakoutPaddleX + breakoutPaddleWidth / 2,
            y: breakoutPaddleY - BALL_RADIUS - 2,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            fireball
        };
    } else {
        let bx, by, vx, vy;
        if (startPos === "left") {
            bx = PLAYER_X + PADDLE_WIDTH + BALL_RADIUS + 5;
            by = playerY + PADDLE_HEIGHT/2;
            vx = Math.abs(BALL_SPEED);
            vy = BALL_SPEED * (Math.random() * 2 - 1);
        } else if (startPos === "right") {
            bx = AI_X - BALL_RADIUS - 5;
            by = (gameState === "playAI" ? aiY : player2Y) + PADDLE_HEIGHT/2;
            vx = -Math.abs(BALL_SPEED);
            vy = BALL_SPEED * (Math.random() * 2 - 1);
        } else {
            bx = GAME_BOX.x + GAME_BOX.w / 2;
            by = GAME_BOX.y + GAME_BOX.h / 2;
            vx = BALL_SPEED * (Math.random() < 0.5 ? 1 : -1);
            vy = BALL_SPEED * (Math.random() * 2 - 1);
        }
        return { x: bx, y: by, vx, vy, fireball };
    }
}

function initBlocks() {
    blocks = [];
    for (let r = 0; r < BLOCK_ROWS; r++) {
        for (let c = 0; c < BLOCK_COLS; c++) {
            blocks.push({
                x: GAME_BOX.x + scale(20) + c * blockWidth,
                y: GAME_BOX.y + scale(40) + r * blockHeight,
                alive: true
            });
        }
    }
}

function spawnPower(x, y, direction = null) {
    let p = powerTypes[Math.floor(Math.random() * powerTypes.length)];
    let vx = 0, vy = 0;
    if (gameState === "soloBreakout") {
        vy = scale(2) + (level-1)*0.1;
        x = Math.max(GAME_BOX.x + scale(16), Math.min(x, GAME_BOX.x + GAME_BOX.w - scale(16)));
    } else if (gameState === "playAI") {
        vx = -scale(2.5);
    } else if (gameState === "playPvP") {
        if (direction === "left") vx = -scale(2.5);
        else if (direction === "right") vx = scale(2.5);
        else vx = (Math.random() < 0.5 ? -1 : 1) * scale(2.5);
    }
    powers.push({
        x, y, vx, vy, type: p.type, emoji: p.emoji, color: p.color, active: true
    });
}
function checkPowerCollision(power) {
    if (gameState === "soloBreakout") {
        if (
            power.y + scale(16) > breakoutPaddleY &&
            power.y - scale(16) < breakoutPaddleY + breakoutPaddleHeight &&
            power.x + scale(16) > breakoutPaddleX &&
            power.x - scale(16) < breakoutPaddleX + breakoutPaddleWidth
        ) return true;
    } else if (gameState === "playAI") {
        if (
            power.x - scale(16) < PLAYER_X + PADDLE_WIDTH &&
            power.x + scale(16) > PLAYER_X &&
            power.y > playerY &&
            power.y < playerY + PADDLE_HEIGHT
        ) return true;
    } else if (gameState === "playPvP") {
        if (
            power.x - scale(16) < PLAYER_X + PADDLE_WIDTH &&
            power.x + scale(16) > PLAYER_X &&
            power.y > playerY &&
            power.y < playerY + PADDLE_HEIGHT
        ) return "left";
        if (
            power.x + scale(16) > AI_X &&
            power.x - scale(16) < AI_X + PADDLE_WIDTH &&
            power.y > player2Y &&
            power.y < player2Y + PADDLE_HEIGHT
        ) return "right";
    }
    return false;
}
function applyPower(type) {
    if (gameState === "soloBreakout") {
        if (type === "paddle+") {
            breakoutPaddleWidth = Math.min(breakoutPaddleWidth * 1.5, GAME_BOX.w - scale(40));
        } else if (type === "ball+") {
            balls.forEach(b => {
                b.vx *= 1.3; b.vy *= 1.3;
            });
        } else if (type === "multi") {
            if (balls.length < 3) balls.push(newBall(fireballActive));
        } else if (type === "fireball") {
            fireballActive = true;
            balls.forEach(b => b.fireball = true);
            setTimeout(() => {
                fireballActive = false;
                balls.forEach(b => b.fireball = false);
            }, 8000);
        }
    } else {
        if (type === "paddle+") {
            PADDLE_HEIGHT = Math.min(PADDLE_HEIGHT * 1.5, scale(220));
        } else if (type === "ball+") {
            balls.forEach(b => {
                b.vx *= 1.3; b.vy *= 1.3;
            });
        } else if (type === "multi") {
            if (balls.length < 3) balls.push(newBall(fireballActive));
        } else if (type === "fireball") {
            fireballActive = true;
            balls.forEach(b => b.fireball = true);
            setTimeout(() => {
                fireballActive = false;
                balls.forEach(b => b.fireball = false);
            }, 8000);
        }
    }
}

function resetGame(mode = "pong") {
    if (mode === "soloBreakout") {
        playerScore = 0; aiScore = 0; level = 1;
        scaleGame();
        balls = [newBall()];
        powers = [];
        fireballActive = false;
        initBlocks();
        balls = [newBall()];
    } else {
        scaleGame();
        balls = [newBall()];
        powers = [];
        fireballActive = false;
        showWinPopup = false;
    }
}

function drawBox() {
    ctx.save();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = scale(4);
    ctx.strokeRect(GAME_BOX.x, GAME_BOX.y, GAME_BOX.w, GAME_BOX.h);
    ctx.restore();
}
function drawMenu() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBox();
    ctx.font = `bold ${scale(32)}px Arial`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('Amritesh Pong Game', canvas.width / 2, GAME_BOX.y + scale(40));
    ctx.font = `bold ${scale(28)}px Arial`;
    ctx.fillText('PONG', canvas.width / 2, GAME_BOX.y + scale(100));
    ctx.font = `bold ${scale(22)}px Arial`;
    menuOptions.forEach((option, idx) => {
        ctx.fillStyle = idx === selectedMenu ? "#0f0" : "#fff";
        ctx.fillText(option, canvas.width / 2, GAME_BOX.y + scale(160 + idx * 44));
    });
    ctx.font = `${scale(13)}px Arial`;
    ctx.fillStyle = '#aaa';
    ctx.fillText('Tap or use Arrow/Enter. Fully mobile & touch friendly!', canvas.width / 2, GAME_BOX.y + GAME_BOX.h - scale(24));
}
function drawAIToggle() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBox();
    ctx.font = `bold ${scale(28)}px Arial`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('Play vs AI - Select Control', canvas.width / 2, GAME_BOX.y + scale(100));
    ctx.font = `bold ${scale(20)}px Arial`;
    aiControlOptions.forEach((option, idx) => {
        ctx.fillStyle = idx === selectedAIControl ? "#0f0" : "#fff";
        ctx.fillText(option, canvas.width / 2, GAME_BOX.y + scale(160 + idx * 40));
    });
    ctx.font = `${scale(13)}px Arial`;
    ctx.fillStyle = '#aaa';
    ctx.fillText('Tap or use Arrow/Enter. Esc/tap outside to return.', canvas.width / 2, GAME_BOX.y + GAME_BOX.h - scale(24));
}
function drawSettings() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBox();
    ctx.font = `bold ${scale(28)}px Arial`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('Settings', canvas.width / 2, GAME_BOX.y + scale(60));
    ctx.font = `bold ${scale(18)}px Arial`;
    settingsOptions.forEach((option, idx) => {
        ctx.fillStyle = idx === selectedSettings ? "#0f0" : "#fff";
        ctx.fillText(option, canvas.width / 2, GAME_BOX.y + scale(140 + idx * 40));
    });
    if (showControls) {
        ctx.font = `${scale(14)}px Arial`;
        ctx.fillStyle = '#fff';
        ctx.fillText('Controls:', canvas.width / 2, GAME_BOX.y + scale(310));
        ctx.fillText('Player 1: W/S or Up/Down or Touch/Drag', canvas.width / 2, GAME_BOX.y + scale(340));
        ctx.fillText('Player 2: Arrow Up/Down or Touch/Drag (PvP)', canvas.width / 2, GAME_BOX.y + scale(360));
        ctx.fillText('Menu: Tap, Arrow Keys, Enter, Esc', canvas.width / 2, GAME_BOX.y + scale(380));
        ctx.fillText('AI Mode: Choose Mouse/Touch or Keyboard', canvas.width / 2, GAME_BOX.y + scale(400));
    }
    if (showAudio) {
        ctx.font = `${scale(16)}px Arial`;
        ctx.fillStyle = '#fff';
        ctx.fillText('Audio settings coming soon!', canvas.width / 2, GAME_BOX.y + scale(350));
    }
    ctx.font = `${scale(13)}px Arial`;
    ctx.fillStyle = '#aaa';
    ctx.fillText('Tap or use Arrow/Enter. Esc/tap outside to return.', canvas.width / 2, GAME_BOX.y + GAME_BOX.h - scale(24));
}
function drawPower(power) {
    ctx.beginPath();
    ctx.arc(power.x, power.y, scale(16), 0, 2 * Math.PI);
    ctx.fillStyle = power.color || "#fff";
    ctx.fill();
    ctx.font = scale(18) + "px Arial";
    ctx.fillStyle = "#000";
    ctx.textAlign = "center";
    ctx.fillText(power.emoji, power.x, power.y + scale(6));
}
function drawBreakoutBlocks() {
    blocks.forEach(block => {
        if (block.alive) {
            ctx.fillStyle = "#ffb347";
            ctx.fillRect(block.x, block.y, blockWidth - scale(6), blockHeight - scale(6));
            ctx.strokeStyle = "#fff";
            ctx.strokeRect(block.x, block.y, blockWidth - scale(6), blockHeight - scale(6));
        }
    });
}
function drawPopup() {
    // Centered, nice padding
    let boxW = scale(360), boxH = scale(220);
    let boxX = GAME_BOX.x + (GAME_BOX.w - boxW) / 2, boxY = GAME_BOX.y + (GAME_BOX.h - boxH) / 2;
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#222";
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.font = `bold ${scale(24)}px Arial`;
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    let msg = "";
    if (winner === "player1") msg = "🏆 Congratulations! You won!";
    else if (winner === "player2") msg = "🏆 Player 2 Wins!";
    else msg = "You tried your best, AI wins!";
    ctx.fillText(msg, boxX + boxW/2, boxY + scale(60));

    ctx.font = `${scale(16)}px Arial`;
    ctx.fillStyle = "#fff";
    ctx.fillText("Score: " + playerScore + " - " + aiScore, boxX + boxW/2, boxY + scale(100));

    // Buttons
    let btnW = scale(110), btnH = scale(40), btnPad = scale(16);
    let btnY = boxY + boxH - btnH - scale(32);
    let btn1X = boxX + boxW/2 - btnPad/2 - btnW, btn2X = boxX + boxW/2 + btnPad/2;
    ctx.fillStyle = popupBtnSelected === 0 ? "#0f0" : "#333";
    ctx.fillRect(btn1X, btnY, btnW, btnH);
    ctx.fillStyle = popupBtnSelected === 1 ? "#0f0" : "#333";
    ctx.fillRect(btn2X, btnY, btnW, btnH);

    ctx.font = `bold ${scale(18)}px Arial`;
    ctx.fillStyle = "#fff";
    ctx.fillText("Play Again", btn1X + btnW/2, btnY + btnH/2 + scale(8));
    ctx.fillText("Home", btn2X + btnW/2, btnY + btnH/2 + scale(8));
    ctx.restore();
}
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBox();
    if (gameState !== "soloBreakout") {
        ctx.setLineDash([scale(8), scale(12)]);
        ctx.strokeStyle = '#555';
        ctx.beginPath();
        ctx.moveTo(GAME_BOX.x + GAME_BOX.w / 2, GAME_BOX.y);
        ctx.lineTo(GAME_BOX.x + GAME_BOX.w / 2, GAME_BOX.y + GAME_BOX.h);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    if (gameState === "soloBreakout") drawBreakoutBlocks();
    ctx.fillStyle = '#fff';
    if (gameState === "soloBreakout") {
        ctx.fillRect(breakoutPaddleX, breakoutPaddleY, breakoutPaddleWidth, breakoutPaddleHeight);
    } else {
        ctx.fillRect(PLAYER_X, playerY, PADDLE_WIDTH, PADDLE_HEIGHT);
        if (gameState === "playAI") {
            ctx.fillRect(AI_X, aiY, PADDLE_WIDTH, PADDLE_HEIGHT);
        } else if (gameState === "playPvP") {
            ctx.fillRect(AI_X, player2Y, PADDLE_WIDTH, PADDLE_HEIGHT);
        }
    }
    balls.forEach(ball => {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, 2 * Math.PI);
        ctx.fillStyle = ball.fireball ? "#f33" : "#fff";
        ctx.fill();
        if (ball.fireball) {
            ctx.strokeStyle = "#ff0";
            ctx.lineWidth = scale(3);
            ctx.stroke();
            ctx.lineWidth = 1;
        }
    });
    powers.forEach(drawPower);

    ctx.font = scale(24) + 'px Arial';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    if (gameState === "soloBreakout") {
        ctx.fillText(`Blocks: ${blocks.filter(b=>b.alive).length}  Level: ${level}`, canvas.width / 2, GAME_BOX.y + scale(28));
    } else {
        ctx.fillText(playerScore, GAME_BOX.x + GAME_BOX.w / 4, GAME_BOX.y + scale(40));
        ctx.fillText(aiScore, GAME_BOX.x + GAME_BOX.w * 3 / 4, GAME_BOX.y + scale(40));
    }
    ctx.font = scale(13) + 'px Arial';
    ctx.fillStyle = '#aaa';
    ctx.fillText('Press Esc or tap bottom to return to menu', canvas.width / 2, GAME_BOX.y + GAME_BOX.h - scale(10));
    if (gameState === "playAI") {
        ctx.font = scale(16) + 'px Arial';
        ctx.fillStyle = '#0f0';
        ctx.textAlign = 'left';
        ctx.fillText('Control: ' + (playAIMode === 'mouse' ? 'Mouse/Touch' : 'Keyboard (W/S)'), GAME_BOX.x + scale(10), GAME_BOX.y + scale(18));
    }
    if (showWinPopup) drawPopup();
}

function update() {
    if (showWinPopup) return;
    // Paddle Control
    if (gameState === "playAI") {
        if (playAIMode === "keyboard") {
            if (keys["w"] || keys["W"] || keys["ArrowUp"]) playerY -= scale(5);
            if (keys["s"] || keys["S"] || keys["ArrowDown"]) playerY += scale(5);
            playerY = Math.max(GAME_BOX.y, Math.min(GAME_BOX.y + GAME_BOX.h - PADDLE_HEIGHT, playerY));
        }
    } else if (gameState === "playPvP") {
        if (keys["w"] || keys["W"]) playerY -= scale(5);
        if (keys["s"] || keys["S"]) playerY += scale(5);
        playerY = Math.max(GAME_BOX.y, Math.min(GAME_BOX.y + GAME_BOX.h - PADDLE_HEIGHT, playerY));
        if (keys["ArrowUp"]) player2Y -= scale(5);
        if (keys["ArrowDown"]) player2Y += scale(5);
        player2Y = Math.max(GAME_BOX.y, Math.min(GAME_BOX.y + GAME_BOX.h - PADDLE_HEIGHT, player2Y));
    } else if (gameState === "soloBreakout") {
        if (keys["a"] || keys["A"] || keys["ArrowLeft"]) breakoutPaddleX -= scale(10);
        if (keys["d"] || keys["D"] || keys["ArrowRight"]) breakoutPaddleX += scale(10);
        breakoutPaddleX = Math.max(GAME_BOX.x, Math.min(GAME_BOX.x + GAME_BOX.w - breakoutPaddleWidth, breakoutPaddleX));
    }

    // AI Paddle
    if (gameState === "playAI") {
        let aiCenter = aiY + PADDLE_HEIGHT / 2;
        let ballY = balls[0].y;
        if (ballY < aiCenter - scale(15)) aiY -= AI_SPEED;
        else if (ballY > aiCenter + scale(15)) aiY += AI_SPEED;
        aiY = Math.max(GAME_BOX.y, Math.min(GAME_BOX.y + GAME_BOX.h - PADDLE_HEIGHT, aiY));
    }

    // Ball Movement + Collisions
    for (let i = balls.length-1; i >= 0; i--) {
        let ball = balls[i];
        ball.x += ball.vx;
        ball.y += ball.vy;

        if (gameState === "soloBreakout") {
            if (ball.x - BALL_RADIUS < GAME_BOX.x) { ball.x = GAME_BOX.x + BALL_RADIUS; ball.vx *= -1; }
            if (ball.x + BALL_RADIUS > GAME_BOX.x + GAME_BOX.w) { ball.x = GAME_BOX.x + GAME_BOX.w - BALL_RADIUS; ball.vx *= -1; }
            if (ball.y - BALL_RADIUS < GAME_BOX.y) { ball.y = GAME_BOX.y + BALL_RADIUS; ball.vy *= -1; }
            if (
                ball.y + BALL_RADIUS > breakoutPaddleY &&
                ball.y - BALL_RADIUS < breakoutPaddleY + breakoutPaddleHeight &&
                ball.x + BALL_RADIUS > breakoutPaddleX &&
                ball.x - BALL_RADIUS < breakoutPaddleX + breakoutPaddleWidth &&
                ball.vy > 0
            ) {
                ball.y = breakoutPaddleY - BALL_RADIUS;
                ball.vy *= -1;
            }
            blocks.forEach(block => {
                if (block.alive &&
                    ball.x + BALL_RADIUS > block.x &&
                    ball.x - BALL_RADIUS < block.x + blockWidth - scale(6) &&
                    ball.y + BALL_RADIUS > block.y &&
                    ball.y - BALL_RADIUS < block.y + blockHeight - scale(6)
                ) {
                    block.alive = false;
                    if (!ball.fireball) ball.vy *= -1;
                    if (Math.random() < 0.33) spawnPower(ball.x, ball.y);
                }
            });
            if (ball.y - BALL_RADIUS > GAME_BOX.y + GAME_BOX.h) {
                balls.splice(i, 1);
            }
        } else if (gameState === "playAI") {
            if (ball.y - BALL_RADIUS < GAME_BOX.y) { ball.y = GAME_BOX.y + BALL_RADIUS; ball.vy *= -1; }
            if (ball.y + BALL_RADIUS > GAME_BOX.y + GAME_BOX.h) { ball.y = GAME_BOX.y + GAME_BOX.h - BALL_RADIUS; ball.vy *= -1; }
            if (
                ball.x - BALL_RADIUS < PLAYER_X + PADDLE_WIDTH &&
                ball.y > playerY &&
                ball.y < playerY + PADDLE_HEIGHT &&
                ball.x > PLAYER_X
            ) {
                ball.x = PLAYER_X + PADDLE_WIDTH + BALL_RADIUS;
                ball.vx = Math.abs(BALL_SPEED);
                ball.vy += (ball.y - (playerY + PADDLE_HEIGHT / 2)) * 0.15;
                if (Math.random() < 0.25) spawnPower(ball.x, ball.y);
            }
            let rightPaddleY = aiY;
            if (
                ball.x + BALL_RADIUS > AI_X &&
                ball.y > rightPaddleY &&
                ball.y < rightPaddleY + PADDLE_HEIGHT &&
                ball.x < AI_X + PADDLE_WIDTH
            ) {
                ball.x = AI_X - BALL_RADIUS;
                ball.vx = -Math.abs(BALL_SPEED);
                ball.vy += (ball.y - (rightPaddleY + PADDLE_HEIGHT / 2)) * 0.15;
                if (Math.random() < 0.25) spawnPower(ball.x, ball.y);
            }
            if (ball.x < GAME_BOX.x) {
                aiScore++;
                lastScorer = "ai";
                if (aiScore >= SCORE_LIMIT) {
                    winner = "ai";
                    showWinPopup = true;
                } else {
                    balls.push(newBall(false, "right"));
                }
                balls.splice(i, 1);
                continue;
            }
            if (ball.x > GAME_BOX.x + GAME_BOX.w) {
                playerScore++;
                lastScorer = "player";
                if (playerScore >= SCORE_LIMIT) {
                    winner = "player1";
                    showWinPopup = true;
                } else {
                    balls.push(newBall(false, "left"));
                }
                balls.splice(i, 1);
                continue;
            }
        } else if (gameState === "playPvP") {
            if (ball.y - BALL_RADIUS < GAME_BOX.y) { ball.y = GAME_BOX.y + BALL_RADIUS; ball.vy *= -1; }
            if (ball.y + BALL_RADIUS > GAME_BOX.y + GAME_BOX.h) { ball.y = GAME_BOX.y + GAME_BOX.h - BALL_RADIUS; ball.vy *= -1; }
            if (
                ball.x - BALL_RADIUS < PLAYER_X + PADDLE_WIDTH &&
                ball.y > playerY &&
                ball.y < playerY + PADDLE_HEIGHT &&
                ball.x > PLAYER_X
            ) {
                ball.x = PLAYER_X + PADDLE_WIDTH + BALL_RADIUS;
                ball.vx = Math.abs(BALL_SPEED);
                ball.vy += (ball.y - (playerY + PADDLE_HEIGHT / 2)) * 0.15;
                if (Math.random() < 0.25) spawnPower(ball.x, ball.y, "right");
            }
            let rightPaddleY = player2Y;
            if (
                ball.x + BALL_RADIUS > AI_X &&
                ball.y > rightPaddleY &&
                ball.y < rightPaddleY + PADDLE_HEIGHT &&
                ball.x < AI_X + PADDLE_WIDTH
            ) {
                ball.x = AI_X - BALL_RADIUS;
                ball.vx = -Math.abs(BALL_SPEED);
                ball.vy += (ball.y - (rightPaddleY + PADDLE_HEIGHT / 2)) * 0.15;
                if (Math.random() < 0.25) spawnPower(ball.x, ball.y, "left");
            }
            if (ball.x < GAME_BOX.x) {
                aiScore++;
                lastScorer = "player2";
                if (aiScore >= SCORE_LIMIT) {
                    winner = "player2";
                    showWinPopup = true;
                } else {
                    balls.push(newBall(false, "right"));
                }
                balls.splice(i, 1);
                continue;
            }
            if (ball.x > GAME_BOX.x + GAME_BOX.w) {
                playerScore++;
                lastScorer = "player1";
                if (playerScore >= SCORE_LIMIT) {
                    winner = "player1";
                    showWinPopup = true;
                } else {
                    balls.push(newBall(false, "left"));
                }
                balls.splice(i, 1);
                continue;
            }
        }
    }

    // SOLO BREAKOUT: Level Up
    if (gameState === "soloBreakout" && blocks.every(b=>!b.alive)) {
        level++;
        scaleGame();
        initBlocks();
        balls = [newBall()];
        powers = [];
        fireballActive = false;
    }

    powers.forEach((p, i) => {
        p.x += p.vx || 0;
        p.y += p.vy || 0;
        if (gameState === "soloBreakout") {
            if (checkPowerCollision(p)) { applyPower(p.type); p.active = false; }
            if (!p.active || p.y > GAME_BOX.y + GAME_BOX.h + scale(40)) powers.splice(i, 1);
        } else if (gameState === "playAI") {
            if (checkPowerCollision(p)) { applyPower(p.type); p.active = false; }
            if (!p.active || p.x < GAME_BOX.x - scale(40)) powers.splice(i, 1);
        } else if (gameState === "playPvP") {
            let hit = checkPowerCollision(p);
            if (hit === "left") { applyPower(p.type); p.active = false; }
            else if (hit === "right") { applyPower(p.type); p.active = false; }
            if (!p.active || p.x < GAME_BOX.x - scale(40) || p.x > GAME_BOX.x + GAME_BOX.w + scale(40)) powers.splice(i, 1);
        }
    });
}

// ========== INPUT: KEYBOARD & TOUCH ==========
let keys = {};
document.addEventListener("keydown", (e) => {
    if (showWinPopup) {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            popupBtnSelected = 1 - popupBtnSelected;
        } else if (e.key === "Enter") {
            handlePopupBtn(popupBtnSelected);
        }
        return;
    }
    keys[e.key] = true;
    if (gameState === "menu") {
        if (e.key === "ArrowUp") selectedMenu = (selectedMenu - 1 + menuOptions.length) % menuOptions.length;
        else if (e.key === "ArrowDown") selectedMenu = (selectedMenu + 1) % menuOptions.length;
        else if (e.key === "Enter") {
            if (selectedMenu === 0) { gameState = "playAIToggle"; selectedAIControl = 0; }
            else if (selectedMenu === 1) { gameState = "playPvP"; resetGame(); }
            else if (selectedMenu === 2) { gameState = "soloBreakout"; resetGame("soloBreakout"); }
            else if (selectedMenu === 3) { gameState = "settings"; selectedSettings = 0; }
        }
    } else if (gameState === "playAIToggle") {
        if (e.key === "ArrowUp") selectedAIControl = (selectedAIControl - 1 + aiControlOptions.length) % aiControlOptions.length;
        else if (e.key === "ArrowDown") selectedAIControl = (selectedAIControl + 1) % aiControlOptions.length;
        else if (e.key === "Enter") {
            if (selectedAIControl === 0) { playAIMode = "mouse"; gameState = "playAI"; resetGame(); }
            else if (selectedAIControl === 1) { playAIMode = "keyboard"; gameState = "playAI"; resetGame(); }
            else if (selectedAIControl === 2) { gameState = "menu"; }
        }
    } else if (gameState === "settings") {
        if (e.key === "ArrowUp") selectedSettings = (selectedSettings - 1 + settingsOptions.length) % settingsOptions.length;
        else if (e.key === "ArrowDown") selectedSettings = (selectedSettings + 1) % settingsOptions.length;
        else if (e.key === "Enter") {
            if (settingsOptions[selectedSettings] === "Controls") { showControls = !showControls; showAudio = false; }
            else if (settingsOptions[selectedSettings] === "Audio") { showAudio = !showAudio; showControls = false; }
            else if (settingsOptions[selectedSettings] === "Back") { gameState = "menu"; showControls = false; showAudio = false; }
        }
    } else if (e.key === "Escape") {
        gameState = "menu";
        showControls = false;
        showAudio = false;
    }
});
document.addEventListener("keyup", (e) => { keys[e.key] = false; });

canvas.addEventListener('mousemove', (e) => {
    if (showWinPopup) return;
    if (gameState === "playAI" && playAIMode === "mouse") {
        const rect = canvas.getBoundingClientRect();
        const mouseY = e.clientY - rect.top;
        playerY = mouseY - PADDLE_HEIGHT / 2;
        playerY = Math.max(GAME_BOX.y, Math.min(GAME_BOX.y + GAME_BOX.h - PADDLE_HEIGHT, playerY));
    }
    if (gameState === "soloBreakout") {
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        breakoutPaddleX = mouseX - breakoutPaddleWidth / 2;
        breakoutPaddleX = Math.max(GAME_BOX.x, Math.min(GAME_BOX.x + GAME_BOX.w - breakoutPaddleWidth, breakoutPaddleX));
    }
});
canvas.addEventListener('touchmove', (e) => {
    if (showWinPopup) return;
    if ((gameState === "playAI" && playAIMode === "mouse")) {
        const rect = canvas.getBoundingClientRect();
        const touch = e.touches[0];
        let touchY = touch.clientY - rect.top;
        playerY = touchY - PADDLE_HEIGHT / 2;
        playerY = Math.max(GAME_BOX.y, Math.min(GAME_BOX.y + GAME_BOX.h - PADDLE_HEIGHT, playerY));
    }
    if (gameState === "soloBreakout") {
        const rect = canvas.getBoundingClientRect();
        const touch = e.touches[0];
        let touchX = touch.clientX - rect.left;
        breakoutPaddleX = touchX - breakoutPaddleWidth / 2;
        breakoutPaddleX = Math.max(GAME_BOX.x, Math.min(GAME_BOX.x + GAME_BOX.w - breakoutPaddleWidth, breakoutPaddleX));
    }
});
canvas.addEventListener('click', function(e) {
    if (showWinPopup) {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left, y = e.clientY - rect.top;
        let boxW = scale(360), boxH = scale(220);
        let boxX = GAME_BOX.x + (GAME_BOX.w - boxW) / 2, boxY = GAME_BOX.y + (GAME_BOX.h - boxH) / 2;
        let btnW = scale(110), btnH = scale(40), btnPad = scale(16);
        let btnY = boxY + boxH - btnH - scale(32);
        let btn1X = boxX + boxW/2 - btnPad/2 - btnW, btn2X = boxX + boxW/2 + btnPad/2;
        if (x > btn1X && x < btn1X+btnW && y > btnY && y < btnY+btnH) {
            handlePopupBtn(0);
        } else if (x > btn2X && x < btn2X+btnW && y > btnY && y < btnY+btnH) {
            handlePopupBtn(1);
        }
        return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (gameState === "menu") {
        for (let idx = 0; idx < menuOptions.length; idx++) {
            let optY = GAME_BOX.y + scale(160 + idx * 44);
            if (y > optY - scale(22) && y < optY + scale(22)) {
                selectedMenu = idx;
                if (idx === 0) { gameState = "playAIToggle"; selectedAIControl = 0; }
                else if (idx === 1) { gameState = "playPvP"; resetGame(); }
                else if (idx === 2) { gameState = "soloBreakout"; resetGame("soloBreakout"); }
                else if (idx === 3) { gameState = "settings"; selectedSettings = 0; }
            }
        }
    } else if (gameState === "playAIToggle") {
        for (let idx = 0; idx < aiControlOptions.length; idx++) {
            let optY = GAME_BOX.y + scale(160 + idx * 40);
            if (y > optY - scale(20) && y < optY + scale(20)) {
                selectedAIControl = idx;
                if (idx === 0) { playAIMode = "mouse"; gameState = "playAI"; resetGame(); }
                else if (idx === 1) { playAIMode = "keyboard"; gameState = "playAI"; resetGame(); }
                else if (idx === 2) { gameState = "menu"; }
            }
        }
    } else if (gameState === "settings") {
        for (let idx = 0; idx < settingsOptions.length; idx++) {
            let optY = GAME_BOX.y + scale(140 + idx * 40);
            if (y > optY - scale(20) && y < optY + scale(20)) {
                selectedSettings = idx;
                if (settingsOptions[idx] === "Controls") { showControls = !showControls; showAudio = false; }
                else if (settingsOptions[idx] === "Audio") { showAudio = !showAudio; showControls = false; }
                else if (settingsOptions[idx] === "Back") { gameState = "menu"; showControls = false; showAudio = false; }
            }
        }
    } else if (gameState === "playAI" || gameState === "playPvP" || gameState === "soloBreakout") {
        if (y > GAME_BOX.y + GAME_BOX.h - scale(44)) gameState = "menu";
    }
});

function handlePopupBtn(idx) {
    if (idx === 0) { // Play again
        showWinPopup = false;
        if (gameState === "playAI" || gameState === "playPvP") {
            playerScore = 0; aiScore = 0;
            balls = [newBall()];
            powers = [];
            fireballActive = false;
        }
    } else { // Home
        showWinPopup = false;
        gameState = "menu";
        playerScore = 0; aiScore = 0;
        balls = [];
        powers = [];
        fireballActive = false;
    }
    popupBtnSelected = 0;
}

function loop() {
    if (gameState === "menu") drawMenu();
    else if (gameState === "settings") drawSettings();
    else if (gameState === "playAIToggle") drawAIToggle();
    else {
        update();
        draw();
    }
    requestAnimationFrame(loop);
}

resetGame();
loop();