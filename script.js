// ====== Базовые ссылки на элементы страницы ======
const game = document.getElementById('game');
const playerEl = document.getElementById('player');
const scoreEl = document.getElementById('score');
const gameOverPanel = document.getElementById('gameOverPanel');
const restartBtn = document.getElementById('restartBtn');

// ====== Константы уровня ======
const GAME_WIDTH = 900;
const GAME_HEIGHT = 420;
const GROUND_Y = 80; // высота пола снизу
const PLAYER_WIDTH = 36;
const PLAYER_HEIGHT = 58;
const ZOMBIE_WIDTH = 36;
const ZOMBIE_HEIGHT = 58;
const BULLET_WIDTH = 12;

// ====== Физика / скорости ======
const MOVE_SPEED = 5;
const JUMP_POWER = 13;
const GRAVITY = 0.7;
const BULLET_SPEED = 10;

// ====== Состояние игры ======
let player;
let zombies;
let bullets;
let score;
let gameRunning;
let keys;

// Отдельный таймер для ограничения частоты выстрелов.
let canShoot = true;

// Запускаем игру сразу после загрузки файла.
initGame();

function initGame() {
  // Обновляем базовое состояние.
  player = {
    x: 80,
    y: getFloorY(PLAYER_HEIGHT),
    vy: 0,
    facing: 1, // 1 = вправо, -1 = влево
    onGround: true,
  };

  // Создаем 2 зомби на одной сцене.
  zombies = [
    createZombie(680, 1.4),
    createZombie(810, 1.0),
  ];

  bullets = [];
  score = 0;
  gameRunning = true;
  keys = {
    left: false,
    right: false,
  };

  // Очищаем старые элементы зомби/пуль перед перезапуском.
  game.querySelectorAll('.zombie, .bullet').forEach((el) => el.remove());

  // Добавляем элементы зомби в DOM.
  zombies.forEach((zombie) => {
    const el = document.createElement('div');
    el.className = 'zombie';
    game.appendChild(el);
    zombie.el = el;
  });

  updateScore();
  gameOverPanel.classList.add('hidden');
  renderPlayer();
  renderZombies();

  // Запускаем игровой цикл.
  requestAnimationFrame(gameLoop);
}

function createZombie(x, speed) {
  return {
    x,
    y: getFloorY(ZOMBIE_HEIGHT),
    speed,
    alive: true,
    el: null,
  };
}

function getFloorY(height) {
  // Координата по Y, чтобы объект стоял на земле.
  return GAME_HEIGHT - GROUND_Y - height;
}

function gameLoop() {
  if (!gameRunning) return;

  updatePlayer();
  updateBullets();
  updateZombies();
  checkLoseCondition();

  renderPlayer();
  renderBullets();
  renderZombies();

  requestAnimationFrame(gameLoop);
}

function updatePlayer() {
  // Горизонтальное движение.
  if (keys.left) {
    player.x -= MOVE_SPEED;
    player.facing = -1;
  }
  if (keys.right) {
    player.x += MOVE_SPEED;
    player.facing = 1;
  }

  // Не даем игроку выйти за границы уровня.
  player.x = clamp(player.x, 0, GAME_WIDTH - PLAYER_WIDTH);

  // Гравитация и прыжок.
  player.vy += GRAVITY;
  player.y += player.vy;

  const floor = getFloorY(PLAYER_HEIGHT);
  if (player.y >= floor) {
    player.y = floor;
    player.vy = 0;
    player.onGround = true;
  } else {
    player.onGround = false;
  }
}

function updateBullets() {
  bullets.forEach((bullet) => {
    bullet.x += BULLET_SPEED * bullet.dir;
  });

  // Убираем пули, которые улетели за экран.
  bullets = bullets.filter((bullet) => bullet.x > -40 && bullet.x < GAME_WIDTH + 40);

  // Проверка попаданий пули в зомби.
  bullets.forEach((bullet) => {
    zombies.forEach((zombie) => {
      if (!zombie.alive) return;
      if (isColliding(bullet, BULLET_WIDTH, 5, zombie, ZOMBIE_WIDTH, ZOMBIE_HEIGHT)) {
        zombie.alive = false;
        bullet.hit = true;
        score += 1;
        updateScore();
      }
    });
  });

  bullets = bullets.filter((bullet) => !bullet.hit);
}

function updateZombies() {
  zombies.forEach((zombie) => {
    if (!zombie.alive) return;

    // Зомби просто идут к игроку.
    const direction = player.x > zombie.x ? 1 : -1;
    zombie.x += zombie.speed * direction;
    zombie.x = clamp(zombie.x, 0, GAME_WIDTH - ZOMBIE_WIDTH);
  });
}

function checkLoseCondition() {
  for (const zombie of zombies) {
    if (!zombie.alive) continue;
    if (isColliding(player, PLAYER_WIDTH, PLAYER_HEIGHT, zombie, ZOMBIE_WIDTH, ZOMBIE_HEIGHT)) {
      endGame();
      return;
    }
  }
}

function endGame() {
  gameRunning = false;
  gameOverPanel.classList.remove('hidden');
}

function shoot() {
  if (!gameRunning || !canShoot) return;

  canShoot = false;

  // Создаем пулю рядом с игроком, в сторону взгляда.
  bullets.push({
    x: player.facing === 1 ? player.x + PLAYER_WIDTH : player.x - BULLET_WIDTH,
    y: player.y + PLAYER_HEIGHT / 2,
    dir: player.facing,
    hit: false,
    el: null,
  });

  // Простая задержка между выстрелами.
  setTimeout(() => {
    canShoot = true;
  }, 250);
}

function renderPlayer() {
  playerEl.style.left = `${player.x}px`;
  playerEl.style.top = `${player.y}px`;
}

function renderZombies() {
  zombies.forEach((zombie) => {
    if (!zombie.el) return;
    zombie.el.style.left = `${zombie.x}px`;
    zombie.el.style.top = `${zombie.y}px`;
    zombie.el.style.display = zombie.alive ? 'block' : 'none';
  });
}

function renderBullets() {
  // Создаем/обновляем DOM-элементы пуль.
  bullets.forEach((bullet) => {
    if (!bullet.el) {
      bullet.el = document.createElement('div');
      bullet.el.className = 'bullet';
      game.appendChild(bullet.el);
    }
    bullet.el.style.left = `${bullet.x}px`;
    bullet.el.style.top = `${bullet.y}px`;
  });

  // Удаляем элементы пуль, которые больше не нужны.
  game.querySelectorAll('.bullet').forEach((el) => {
    const stillExists = bullets.some((bullet) => bullet.el === el);
    if (!stillExists) el.remove();
  });
}

function updateScore() {
  scoreEl.textContent = String(score);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function isColliding(a, aw, ah, b, bw, bh) {
  return (
    a.x < b.x + bw &&
    a.x + aw > b.x &&
    a.y < b.y + bh &&
    a.y + ah > b.y
  );
}

// ====== Управление клавишами ======
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();

  if (key === 'a' || event.key === 'ArrowLeft') {
    keys.left = true;
  }

  if (key === 'd' || event.key === 'ArrowRight') {
    keys.right = true;
  }

  if (event.code === 'Space' && player.onGround && gameRunning) {
    player.vy = -JUMP_POWER;
    player.onGround = false;
  }

  if (key === 'f' || event.key === 'Enter') {
    shoot();
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();

  if (key === 'a' || event.key === 'ArrowLeft') {
    keys.left = false;
  }

  if (key === 'd' || event.key === 'ArrowRight') {
    keys.right = false;
  }
});

restartBtn.addEventListener('click', initGame);
