/**
 * NEON TETRIS - Game Logic
 * Modern Tetris implementation with keyboard controls and next block preview
 */

// ==========================================
// GAME CONFIGURATION
// ==========================================
const CONFIG = {
    COLS: 10,
    ROWS: 20,
    BLOCK_SIZE: 30,
    PREVIEW_BLOCK_SIZE: 25,
    INITIAL_DROP_INTERVAL: 1000,
    MIN_DROP_INTERVAL: 100,
    SPEED_INCREASE_PER_LEVEL: 50,
    LINES_PER_LEVEL: 10,
    POINTS: {
        SINGLE: 100,
        DOUBLE: 300,
        TRIPLE: 500,
        TETRIS: 800
    }
};

// Tetromino shapes and colors
const TETROMINOS = {
    I: {
        shape: [
            [0, 0, 0, 0],
            [1, 1, 1, 1],
            [0, 0, 0, 0],
            [0, 0, 0, 0]
        ],
        color: '#00f5ff',
        glow: 'rgba(0, 245, 255, 0.6)'
    },
    O: {
        shape: [
            [1, 1],
            [1, 1]
        ],
        color: '#ffff00',
        glow: 'rgba(255, 255, 0, 0.6)'
    },
    T: {
        shape: [
            [0, 1, 0],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#bf00ff',
        glow: 'rgba(191, 0, 255, 0.6)'
    },
    S: {
        shape: [
            [0, 1, 1],
            [1, 1, 0],
            [0, 0, 0]
        ],
        color: '#39ff14',
        glow: 'rgba(57, 255, 20, 0.6)'
    },
    Z: {
        shape: [
            [1, 1, 0],
            [0, 1, 1],
            [0, 0, 0]
        ],
        color: '#ff0040',
        glow: 'rgba(255, 0, 64, 0.6)'
    },
    J: {
        shape: [
            [1, 0, 0],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#0080ff',
        glow: 'rgba(0, 128, 255, 0.6)'
    },
    L: {
        shape: [
            [0, 0, 1],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#ff6600',
        glow: 'rgba(255, 102, 0, 0.6)'
    }
};

const TETROMINO_KEYS = Object.keys(TETROMINOS);

// ==========================================
// GAME STATE
// ==========================================
class GameState {
    constructor() {
        this.reset();
    }

    reset() {
        this.board = this.createEmptyBoard();
        this.score = 0;
        this.level = 1;
        this.linesCleared = 0; // Internal counter for level calculation
        this.currentPiece = null;
        this.nextPiece = null;
        this.gameOver = false;
        this.paused = false;
        this.showingResults = false; // Flag to block input during game over transition
        this.dropInterval = CONFIG.INITIAL_DROP_INTERVAL;
        this.lastDropTime = 0;
        this.startTime = 0; // Play time tracking
        this.playTime = 0; // Total play time in seconds
        this.pausedTime = 0; // Time when paused

        // Saved final results for modal
        this.finalResults = {
            score: 0,
            level: 1,
            playTime: 0,
            // DB에서 가져온 최고 기록 정보
            highScore: 0,
            highScorePlayTime: 0
        };
    }

    createEmptyBoard() {
        return Array.from({ length: CONFIG.ROWS }, () =>
            Array(CONFIG.COLS).fill(null)
        );
    }
}

// ==========================================
// TETROMINO CLASS
// ==========================================
class Tetromino {
    constructor(type) {
        this.type = type;
        this.shape = TETROMINOS[type].shape.map(row => [...row]);
        this.color = TETROMINOS[type].color;
        this.glow = TETROMINOS[type].glow;
        this.x = Math.floor((CONFIG.COLS - this.shape[0].length) / 2);
        this.y = 0;
    }

    rotate() {
        const N = this.shape.length;
        const rotated = Array.from({ length: N }, () => Array(N).fill(0));

        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                rotated[x][N - 1 - y] = this.shape[y][x];
            }
        }

        return rotated;
    }
}

// ==========================================
// GAME ENGINE
// ==========================================
class TetrisGame {
    constructor() {
        // Canvas elements
        this.canvas = document.getElementById('gameBoard');
        this.ctx = this.canvas.getContext('2d');
        this.nextCanvas = document.getElementById('nextBlock');
        this.nextCtx = this.nextCanvas.getContext('2d');

        // UI elements
        this.scoreElement = document.getElementById('score');
        this.levelElement = document.getElementById('level');
        this.timeElement = document.getElementById('time');
        this.overlay = document.getElementById('gameOverlay');
        this.overlayTitle = document.getElementById('overlayTitle');
        this.overlaySubtitle = document.getElementById('overlaySubtitle');
        this.startButton = document.getElementById('startButton');

        // Opal modal elements
        this.opalModal = document.getElementById('opalModal');
        this.openOpalBtn = document.getElementById('openOpalBtn');
        this.opalCloseBtn = document.getElementById('opalCloseBtn');
        this.playAgainBtn = document.getElementById('playAgainBtn');
        this.currentPlayScoreElement = document.getElementById('currentPlayScore');
        this.currentPlayTimeElement = document.getElementById('currentPlayTime');
        this.highScoreElement = document.getElementById('highScore');
        this.highScorePlayTimeElement = document.getElementById('highScorePlayTime');
        this.finalLevelElement = document.getElementById('finalLevel');

        // Opal URL
        this.opalUrl = 'https://opal.google/?flow=drive:/1K-sS6x5YTAj3ZSfayRJAd3OYYByA6zc1&shared&mode=app';

        // Game state
        this.state = new GameState();
        this.animationId = null;

        // Bind methods
        this.gameLoop = this.gameLoop.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);

        // Initialize
        this.init();
    }

    init() {
        this.startButton.addEventListener('click', () => this.handleStartButtonClick());
        document.addEventListener('keydown', this.handleKeyDown);

        // Opal modal event listeners
        this.opalCloseBtn.addEventListener('click', () => this.closeOpalModal());
        this.openOpalBtn.addEventListener('click', () => this.openOpalAnalysis());
        this.playAgainBtn.addEventListener('click', () => {
            this.closeOpalModal();
            this.startGame();
        });

        this.draw();
    }

    handleStartButtonClick() {
        // If paused, resume instead of starting new game
        if (this.state.paused) {
            this.resumeGame();
        } else {
            this.startGame();
        }
    }

    closeOpalModal() {
        this.opalModal.classList.remove('active');
    }

    openOpalAnalysis() {
        // Open Opal in a new window/tab
        window.open(this.opalUrl, '_blank', 'noopener,noreferrer');
    }

    showOpalModal() {
        // Update final stats from saved results (not current state which may be reset)
        const results = this.state.finalResults;

        // 이번 플레이 결과
        this.currentPlayScoreElement.textContent = results.score;

        // 이번 플레이 시간 (MM:SS 형식)
        const currentMinutes = Math.floor(results.playTime / 60);
        const currentSeconds = results.playTime % 60;
        this.currentPlayTimeElement.textContent = `${currentMinutes}:${currentSeconds.toString().padStart(2, '0')}`;

        // 역대 최고 기록 (DB에서 가져온 값)
        this.highScoreElement.textContent = results.highScore;

        // 최고 기록 당시 플레이 시간 (MM:SS 형식)
        const highMinutes = Math.floor(results.highScorePlayTime / 60);
        const highSeconds = results.highScorePlayTime % 60;
        this.highScorePlayTimeElement.textContent = `${highMinutes}:${highSeconds.toString().padStart(2, '0')}`;

        // 도달 레벨
        this.finalLevelElement.textContent = results.level;

        // Show modal
        this.opalModal.classList.add('active');
    }

    startGame() {
        this.state.reset();
        this.state.startTime = Date.now(); // Start play time tracking
        this.updateUI();
        this.spawnPiece();
        this.overlay.classList.add('hidden');
        this.state.lastDropTime = performance.now();
        this.animationId = requestAnimationFrame(this.gameLoop);
    }

    gameLoop(currentTime) {
        if (this.state.gameOver || this.state.paused) {
            return;
        }

        const deltaTime = currentTime - this.state.lastDropTime;

        if (deltaTime >= this.state.dropInterval) {
            this.moveDown();
            this.state.lastDropTime = currentTime;
        }

        // Update time display
        this.updateTimeDisplay();

        this.draw();
        this.animationId = requestAnimationFrame(this.gameLoop);
    }

    handleKeyDown(event) {
        // Block all input during game over transition (showing results)
        if (this.state.showingResults) {
            event.preventDefault();
            return;
        }

        if (this.state.gameOver && event.key !== 'Enter') return;

        switch (event.key) {
            case 'ArrowLeft':
                event.preventDefault();
                this.moveLeft();
                break;
            case 'ArrowRight':
                event.preventDefault();
                this.moveRight();
                break;
            case 'ArrowDown':
                event.preventDefault();
                this.softDrop();
                break;
            case 'ArrowUp':
                event.preventDefault();
                this.rotatePiece();
                break;
            case ' ':
                event.preventDefault();
                this.hardDrop();
                break;
            case 'p':
            case 'P':
                this.togglePause();
                break;
            case 'Enter':
                if (this.state.gameOver) {
                    this.startGame();
                }
                break;
        }
    }

    spawnPiece() {
        if (this.state.nextPiece) {
            this.state.currentPiece = this.state.nextPiece;
            this.state.currentPiece.x = Math.floor((CONFIG.COLS - this.state.currentPiece.shape[0].length) / 2);
            this.state.currentPiece.y = 0;
        } else {
            const randomType = TETROMINO_KEYS[Math.floor(Math.random() * TETROMINO_KEYS.length)];
            this.state.currentPiece = new Tetromino(randomType);
        }

        // Generate next piece
        const nextType = TETROMINO_KEYS[Math.floor(Math.random() * TETROMINO_KEYS.length)];
        this.state.nextPiece = new Tetromino(nextType);

        // Check for game over
        if (this.checkCollision(this.state.currentPiece, 0, 0)) {
            this.endGame();
        }

        this.drawNextPiece();
    }

    checkCollision(piece, offsetX, offsetY, newShape = null) {
        const shape = newShape || piece.shape;

        for (let y = 0; y < shape.length; y++) {
            for (let x = 0; x < shape[y].length; x++) {
                if (shape[y][x]) {
                    const newX = piece.x + x + offsetX;
                    const newY = piece.y + y + offsetY;

                    // Check boundaries
                    if (newX < 0 || newX >= CONFIG.COLS || newY >= CONFIG.ROWS) {
                        return true;
                    }

                    // Check collision with placed pieces
                    if (newY >= 0 && this.state.board[newY][newX]) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    moveLeft() {
        if (!this.state.currentPiece || this.state.paused) return;
        if (!this.checkCollision(this.state.currentPiece, -1, 0)) {
            this.state.currentPiece.x--;
            this.draw();
        }
    }

    moveRight() {
        if (!this.state.currentPiece || this.state.paused) return;
        if (!this.checkCollision(this.state.currentPiece, 1, 0)) {
            this.state.currentPiece.x++;
            this.draw();
        }
    }

    moveDown() {
        if (!this.state.currentPiece || this.state.paused) return;

        if (!this.checkCollision(this.state.currentPiece, 0, 1)) {
            this.state.currentPiece.y++;
        } else {
            this.lockPiece();
        }
    }

    softDrop() {
        if (!this.state.currentPiece || this.state.paused) return;

        if (!this.checkCollision(this.state.currentPiece, 0, 1)) {
            this.state.currentPiece.y++;
            this.draw();
        }
    }

    hardDrop() {
        if (!this.state.currentPiece || this.state.paused) return;

        let dropDistance = 0;
        while (!this.checkCollision(this.state.currentPiece, 0, dropDistance + 1)) {
            dropDistance++;
        }

        this.state.currentPiece.y += dropDistance;
        this.lockPiece();
    }

    rotatePiece() {
        if (!this.state.currentPiece || this.state.paused) return;

        const rotated = this.state.currentPiece.rotate();

        // Try rotation, with wall kicks
        const kicks = [0, -1, 1, -2, 2];

        for (const kick of kicks) {
            if (!this.checkCollision(this.state.currentPiece, kick, 0, rotated)) {
                this.state.currentPiece.shape = rotated;
                this.state.currentPiece.x += kick;
                this.draw();
                return;
            }
        }
    }

    lockPiece() {
        const piece = this.state.currentPiece;

        // Place piece on board
        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    const boardY = piece.y + y;
                    const boardX = piece.x + x;

                    if (boardY >= 0) {
                        this.state.board[boardY][boardX] = {
                            color: piece.color,
                            glow: piece.glow
                        };
                    }
                }
            }
        }

        // Clear lines
        this.clearLines();

        // Spawn new piece
        this.spawnPiece();
    }

    clearLines() {
        let linesCleared = 0;

        for (let y = CONFIG.ROWS - 1; y >= 0; y--) {
            if (this.state.board[y].every(cell => cell !== null)) {
                // Remove the line
                this.state.board.splice(y, 1);
                // Add empty line at top
                this.state.board.unshift(Array(CONFIG.COLS).fill(null));
                linesCleared++;
                y++; // Check the same row again
            }
        }

        if (linesCleared > 0) {
            // Update score based on lines cleared
            const points = [0, CONFIG.POINTS.SINGLE, CONFIG.POINTS.DOUBLE,
                CONFIG.POINTS.TRIPLE, CONFIG.POINTS.TETRIS];
            this.state.score += points[linesCleared] * this.state.level;
            this.state.linesCleared += linesCleared;

            // Level up check
            const newLevel = Math.floor(this.state.linesCleared / CONFIG.LINES_PER_LEVEL) + 1;
            if (newLevel > this.state.level) {
                this.state.level = newLevel;
                this.state.dropInterval = Math.max(
                    CONFIG.MIN_DROP_INTERVAL,
                    CONFIG.INITIAL_DROP_INTERVAL - (this.state.level - 1) * CONFIG.SPEED_INCREASE_PER_LEVEL
                );
            }

            this.updateUI();
            this.animateScore();
        }
    }

    togglePause() {
        if (this.state.gameOver) return;

        // If game hasn't started yet (no current piece), do nothing
        if (!this.state.currentPiece) return;

        if (this.state.paused) {
            // Currently paused, so resume
            this.resumeGame();
        } else {
            // Currently playing, so pause
            this.state.paused = true;
            this.state.pausedTime = Date.now();
            this.overlayTitle.textContent = 'PAUSED';
            this.overlaySubtitle.textContent = 'Press P to resume';
            this.startButton.textContent = 'RESUME';
            this.overlay.classList.remove('hidden');
            cancelAnimationFrame(this.animationId);
        }
    }

    resumeGame() {
        // Adjust start time by the paused duration
        if (this.state.pausedTime > 0) {
            const pauseDuration = Date.now() - this.state.pausedTime;
            this.state.startTime += pauseDuration;
            this.state.pausedTime = 0;
        }

        this.state.paused = false;
        this.overlay.classList.add('hidden');
        this.state.lastDropTime = performance.now();
        this.animationId = requestAnimationFrame(this.gameLoop);
    }

    endGame() {
        this.state.gameOver = true;
        this.state.showingResults = true; // Block input during transition
        cancelAnimationFrame(this.animationId);

        // Calculate total play time
        this.state.playTime = Math.floor((Date.now() - this.state.startTime) / 1000);

        // Save final results before they get reset
        this.state.finalResults = {
            score: this.state.score,
            level: this.state.level,
            playTime: this.state.playTime
        };

        this.overlayTitle.textContent = 'GAME OVER';
        this.overlaySubtitle.textContent = `Final Score: ${this.state.score}`;
        this.startButton.textContent = 'RESTART';
        this.overlay.classList.remove('hidden');

        // 점수 저장 시도 (로그인된 경우에만)
        this.saveScore();

        // Show Opal analysis modal after a short delay
        setTimeout(() => {
            this.showOpalModal();
            this.state.showingResults = false; // Allow input again
        }, 1000);
    }

    // 점수를 서버에 저장하는 함수
    async saveScore() {
        // 로그인 상태 확인
        const user = window.authManager ? window.authManager.getCurrentUser() : null;

        if (!user) {
            // 로그인하지 않은 경우 최고 기록 정보를 0으로 설정
            this.state.finalResults.highScore = 0;
            this.state.finalResults.highScorePlayTime = 0;
            console.log('로그인하지 않았습니다. 점수가 저장되지 않습니다.');
            return;
        }

        try {
            // 서버에 점수 및 플레이 시간 저장 요청
            const response = await fetch('/api/scores', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-client-key': 'tetris_game_client_2024'
                },
                body: JSON.stringify({
                    userId: user.id,
                    score: this.state.finalResults.score,
                    playTime: this.state.finalResults.playTime // 플레이 시간 추가 (초 단위)
                })
            });

            const result = await response.json();

            if (result.success) {
                console.log('점수 저장 성공:', result.data);

                // DB에서 가져온 최고 기록 정보를 저장
                if (result.isNewRecord) {
                    // 최고 기록 갱신 성공
                    if (result.previousScore !== undefined) {
                        // 기존 기록이 있었던 경우 - 갱신 전 DB 값 사용
                        this.state.finalResults.highScore = result.previousScore;
                        this.state.finalResults.highScorePlayTime = result.previousPlayTime || 0;
                    } else {
                        // 첫 플레이인 경우 - 현재 점수가 최고 기록
                        this.state.finalResults.highScore = this.state.finalResults.score;
                        this.state.finalResults.highScorePlayTime = this.state.finalResults.playTime;
                    }
                } else {
                    // 최고 기록 갱신 실패 - DB의 최고 기록 사용
                    this.state.finalResults.highScore = result.data.score || result.highScore || 0;
                    this.state.finalResults.highScorePlayTime = result.data.play_time || 0;
                }
            } else {
                console.error('점수 저장 실패:', result.error);
                // 저장 실패 시 최고 기록 정보를 0으로 설정
                this.state.finalResults.highScore = 0;
                this.state.finalResults.highScorePlayTime = 0;
            }
        } catch (error) {
            console.error('점수 저장 에러:', error);
            // 서버 연결 실패 시 최고 기록 정보를 0으로 설정
            this.state.finalResults.highScore = 0;
            this.state.finalResults.highScorePlayTime = 0;
        }
    }

    // ==========================================
    // DRAWING METHODS
    // ==========================================
    draw() {
        // Clear canvas
        this.ctx.fillStyle = '#0d0d15';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw grid
        this.drawGrid();

        // Draw placed pieces
        this.drawBoard();

        // Draw ghost piece
        this.drawGhostPiece();

        // Draw current piece
        this.drawCurrentPiece();
    }

    drawGrid() {
        this.ctx.strokeStyle = 'rgba(0, 245, 255, 0.1)';
        this.ctx.lineWidth = 0.5;

        // Vertical lines
        for (let x = 0; x <= CONFIG.COLS; x++) {
            this.ctx.beginPath();
            this.ctx.moveTo(x * CONFIG.BLOCK_SIZE, 0);
            this.ctx.lineTo(x * CONFIG.BLOCK_SIZE, this.canvas.height);
            this.ctx.stroke();
        }

        // Horizontal lines
        for (let y = 0; y <= CONFIG.ROWS; y++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y * CONFIG.BLOCK_SIZE);
            this.ctx.lineTo(this.canvas.width, y * CONFIG.BLOCK_SIZE);
            this.ctx.stroke();
        }
    }

    drawBlock(x, y, color, glow, size = CONFIG.BLOCK_SIZE, ctx = this.ctx) {
        const padding = 1;
        const innerSize = size - padding * 2;

        // Glow effect
        ctx.shadowColor = glow;
        ctx.shadowBlur = 10;

        // Main block
        ctx.fillStyle = color;
        ctx.fillRect(
            x * size + padding,
            y * size + padding,
            innerSize,
            innerSize
        );

        // Inner highlight
        ctx.shadowBlur = 0;
        const gradient = ctx.createLinearGradient(
            x * size,
            y * size,
            x * size + size,
            y * size + size
        );
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
        gradient.addColorStop(0.5, 'transparent');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.3)');

        ctx.fillStyle = gradient;
        ctx.fillRect(
            x * size + padding,
            y * size + padding,
            innerSize,
            innerSize
        );

        // Border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(
            x * size + padding + 0.5,
            y * size + padding + 0.5,
            innerSize - 1,
            innerSize - 1
        );
    }

    drawBoard() {
        for (let y = 0; y < CONFIG.ROWS; y++) {
            for (let x = 0; x < CONFIG.COLS; x++) {
                const cell = this.state.board[y][x];
                if (cell) {
                    this.drawBlock(x, y, cell.color, cell.glow);
                }
            }
        }
    }

    drawCurrentPiece() {
        if (!this.state.currentPiece) return;

        const piece = this.state.currentPiece;

        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    this.drawBlock(
                        piece.x + x,
                        piece.y + y,
                        piece.color,
                        piece.glow
                    );
                }
            }
        }
    }

    drawGhostPiece() {
        if (!this.state.currentPiece) return;

        const piece = this.state.currentPiece;

        // Find ghost position
        let ghostY = piece.y;
        while (!this.checkCollision(piece, 0, ghostY - piece.y + 1)) {
            ghostY++;
        }

        if (ghostY === piece.y) return;

        // Draw ghost
        this.ctx.globalAlpha = 0.3;
        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    this.drawBlock(
                        piece.x + x,
                        ghostY + y,
                        piece.color,
                        piece.glow
                    );
                }
            }
        }
        this.ctx.globalAlpha = 1;
    }

    drawNextPiece() {
        // Clear next canvas
        this.nextCtx.fillStyle = 'transparent';
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);

        if (!this.state.nextPiece) return;

        const piece = this.state.nextPiece;
        const size = CONFIG.PREVIEW_BLOCK_SIZE;

        // Center the piece
        const offsetX = (this.nextCanvas.width - piece.shape[0].length * size) / 2;
        const offsetY = (this.nextCanvas.height - piece.shape.length * size) / 2;

        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    const drawX = offsetX + x * size;
                    const drawY = offsetY + y * size;

                    // Glow effect
                    this.nextCtx.shadowColor = piece.glow;
                    this.nextCtx.shadowBlur = 8;

                    // Main block
                    this.nextCtx.fillStyle = piece.color;
                    this.nextCtx.fillRect(drawX + 1, drawY + 1, size - 2, size - 2);

                    // Reset shadow
                    this.nextCtx.shadowBlur = 0;

                    // Border
                    this.nextCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                    this.nextCtx.lineWidth = 1;
                    this.nextCtx.strokeRect(drawX + 1.5, drawY + 1.5, size - 3, size - 3);
                }
            }
        }
    }

    // ==========================================
    // UI METHODS
    // ==========================================
    updateUI() {
        this.scoreElement.textContent = this.state.score;
        this.levelElement.textContent = this.state.level;
        this.timeElement.textContent = '0:00';
    }

    updateTimeDisplay() {
        if (this.state.startTime === 0) return;

        const elapsed = Math.floor((Date.now() - this.state.startTime) / 1000);
        const minutes = Math.floor(elapsed / 60);
        const seconds = elapsed % 60;
        this.timeElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    updateScore() {
        this.scoreElement.textContent = this.state.score;
    }

    animateScore() {
        this.scoreElement.classList.remove('score-animate');
        void this.scoreElement.offsetWidth; // Trigger reflow
        this.scoreElement.classList.add('score-animate');
    }
}

// ==========================================
// AUTH MANAGER - 인증 관리
// ==========================================
class AuthManager {
    constructor() {
        // HTML 요소 가져오기
        this.authForms = document.getElementById('authForms');
        this.authLoggedIn = document.getElementById('authLoggedIn');
        this.welcomeMessage = document.getElementById('welcomeMessage');

        // 로그인 폼 요소
        this.loginUsername = document.getElementById('loginUsername');
        this.loginPassword = document.getElementById('loginPassword');
        this.loginButton = document.getElementById('loginButton');

        // 회원가입 폼 요소
        this.signupUsername = document.getElementById('signupUsername');
        this.signupPassword = document.getElementById('signupPassword');
        this.signupButton = document.getElementById('signupButton');

        // 로그아웃 버튼
        this.logoutButton = document.getElementById('logoutButton');

        // 이벤트 리스너 등록
        this.setupEventListeners();

        // 초기 로그인 상태 확인
        this.checkLoginStatus();
    }

    // 이벤트 리스너 설정
    setupEventListeners() {
        // 로그인 버튼 클릭 이벤트
        this.loginButton.addEventListener('click', () => this.handleLogin());

        // 회원가입 버튼 클릭 이벤트
        this.signupButton.addEventListener('click', () => this.handleSignup());

        // 로그아웃 버튼 클릭 이벤트
        this.logoutButton.addEventListener('click', () => this.handleLogout());

        // Enter 키로 로그인/회원가입 실행
        this.loginPassword.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleLogin();
        });

        this.signupPassword.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSignup();
        });
    }

    // 로그인 상태 확인 (localStorage에서 유저 정보 가져오기)
    checkLoginStatus() {
        const userStr = localStorage.getItem('tetrisUser');
        if (userStr) {
            try {
                const user = JSON.parse(userStr);
                this.showLoggedInState(user);
            } catch (e) {
                console.error('유저 정보 파싱 에러:', e);
                localStorage.removeItem('tetrisUser');
            }
        }
    }

    // 로그인 처리
    async handleLogin() {
        const username = this.loginUsername.value.trim();
        const password = this.loginPassword.value;

        // 입력 검증
        if (!username || !password) {
            alert('유저 이름과 비밀번호를 입력해주세요.');
            return;
        }

        try {
            // 서버에 로그인 요청
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });

            const result = await response.json();

            if (result.success) {
                // 로그인 성공 - localStorage에 유저 정보 저장
                localStorage.setItem('tetrisUser', JSON.stringify(result.data));

                // UI 업데이트
                this.showLoggedInState(result.data);

                // 입력 필드 초기화
                this.loginUsername.value = '';
                this.loginPassword.value = '';

                alert('로그인에 성공했습니다!');
            } else {
                alert(result.error || '로그인에 실패했습니다.');
            }
        } catch (error) {
            console.error('로그인 에러:', error);
            alert('로그인 중 오류가 발생했습니다.');
        }
    }

    // 회원가입 처리
    async handleSignup() {
        const username = this.signupUsername.value.trim();
        const password = this.signupPassword.value;

        // 입력 검증
        if (!username || !password) {
            alert('유저 이름과 비밀번호를 입력해주세요.');
            return;
        }

        if (password.length < 4) {
            alert('비밀번호는 최소 4자 이상이어야 합니다.');
            return;
        }

        try {
            // 서버에 회원가입 요청
            const response = await fetch('/api/users', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-client-key': 'tetris_game_client_2024'
                },
                body: JSON.stringify({ username, password })
            });

            const result = await response.json();

            if (result.success) {
                // 회원가입 성공
                alert('회원가입에 성공했습니다! 로그인해주세요.');

                // 입력 필드 초기화
                this.signupUsername.value = '';
                this.signupPassword.value = '';
            } else {
                alert(result.error || '회원가입에 실패했습니다.');
            }
        } catch (error) {
            console.error('회원가입 에러:', error);
            alert('회원가입 중 오류가 발생했습니다.');
        }
    }

    // 로그아웃 처리
    handleLogout() {
        // localStorage에서 유저 정보 삭제
        localStorage.removeItem('tetrisUser');

        // UI 업데이트
        this.showLoginForm();

        alert('로그아웃되었습니다.');
    }

    // 로그인 상태 UI 표시
    showLoggedInState(user) {
        this.authForms.style.display = 'none';
        this.authLoggedIn.style.display = 'flex';
        this.welcomeMessage.textContent = `${user.username}님 환영합니다!`;
    }

    // 로그인 폼 UI 표시
    showLoginForm() {
        this.authForms.style.display = 'flex';
        this.authLoggedIn.style.display = 'none';
    }

    // 현재 로그인된 유저 정보 가져오기
    getCurrentUser() {
        const userStr = localStorage.getItem('tetrisUser');
        if (userStr) {
            try {
                return JSON.parse(userStr);
            } catch (e) {
                return null;
            }
        }
        return null;
    }
}

// ==========================================
// INITIALIZE GAME
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const game = new TetrisGame();
    const authManager = new AuthManager();

    // 전역에서 접근 가능하도록 설정
    window.authManager = authManager;
});
