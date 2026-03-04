(function () {
  'use strict';

  // --- State ---
  const state = {
    questions: [],
    currentIndex: 0,
    score: 0,
    playerName: '',
    timer: null,
    timerInterval: null,
    timeLeft: 0,
    answered: false,
  };

  const QUESTION_TIME = 15; // seconds
  const FEEDBACK_DELAY = 1500; // ms

  // --- DOM refs ---
  const welcomeScreen = document.getElementById('welcome-screen');
  const gameScreen = document.getElementById('game-screen');
  const resultsScreen = document.getElementById('results-screen');
  const playerNameInput = document.getElementById('player-name');
  const startBtn = document.getElementById('start-btn');
  const questionProgress = document.getElementById('question-progress');
  const scoreValue = document.getElementById('score-value');
  const timerBar = document.getElementById('timer-bar');
  const questionText = document.getElementById('question-text');
  const answersGrid = document.getElementById('answers-grid');
  const finalScore = document.getElementById('final-score');
  const finalPercentage = document.getElementById('final-percentage');
  const leaderboardBody = document.getElementById('leaderboard-body');
  const playAgainBtn = document.getElementById('play-again-btn');

  // --- Utilities ---
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function clearChildren(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function showScreen(screen) {
    [welcomeScreen, gameScreen, resultsScreen].forEach(function (s) {
      s.classList.remove('active');
    });
    screen.classList.add('active');
  }

  // --- Welcome ---
  playerNameInput.addEventListener('input', function () {
    startBtn.disabled = playerNameInput.value.trim().length === 0;
  });

  playerNameInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && playerNameInput.value.trim().length > 0) {
      startGame();
    }
  });

  startBtn.addEventListener('click', startGame);
  playAgainBtn.addEventListener('click', resetGame);

  // --- Game flow ---
  async function startGame() {
    state.playerName = playerNameInput.value.trim();
    if (!state.playerName) return;

    startBtn.disabled = true;
    startBtn.textContent = 'Loading...';

    try {
      const res = await fetch('/api/questions');
      if (!res.ok) throw new Error('Failed to fetch questions');
      const data = await res.json();
      state.questions = shuffle(data);
      state.currentIndex = 0;
      state.score = 0;
      scoreValue.textContent = '0';
      showScreen(gameScreen);
      showQuestion();
    } catch (err) {
      startBtn.textContent = 'Start Game';
      startBtn.disabled = false;
      alert('Could not load questions. Please try again.');
    }
  }

  function showQuestion() {
    const q = state.questions[state.currentIndex];
    const total = state.questions.length;

    state.answered = false;
    questionProgress.textContent = (state.currentIndex + 1) + '/' + total;
    questionText.textContent = q.question;

    // Build shuffled answers keeping track of correct one
    const answers = q.answers.map(function (text, idx) {
      return { text: text, isCorrect: idx === q.correct };
    });
    const shuffled = shuffle(answers);

    clearChildren(answersGrid);
    shuffled.forEach(function (ans) {
      const btn = document.createElement('button');
      btn.className = 'answer-btn';
      btn.textContent = ans.text;
      btn.dataset.correct = ans.isCorrect;
      btn.addEventListener('click', function () {
        handleAnswer(btn, ans.isCorrect);
      });
      answersGrid.appendChild(btn);
    });

    startTimer();
  }

  function startTimer() {
    state.timeLeft = QUESTION_TIME;
    timerBar.style.width = '100%';
    timerBar.className = 'timer-bar';

    clearInterval(state.timerInterval);
    clearTimeout(state.timer);

    const tickMs = 250;
    state.timerInterval = setInterval(function () {
      state.timeLeft -= tickMs / 1000;
      if (state.timeLeft < 0) state.timeLeft = 0;

      const pct = (state.timeLeft / QUESTION_TIME) * 100;
      timerBar.style.width = pct + '%';

      if (state.timeLeft <= 5) {
        timerBar.className = 'timer-bar danger';
      } else if (state.timeLeft <= 10) {
        timerBar.className = 'timer-bar warning';
      }
    }, tickMs);

    state.timer = setTimeout(function () {
      if (!state.answered) {
        handleTimeout();
      }
    }, QUESTION_TIME * 1000);
  }

  function stopTimer() {
    clearInterval(state.timerInterval);
    clearTimeout(state.timer);
  }

  function handleAnswer(clickedBtn, isCorrect) {
    if (state.answered) return;
    state.answered = true;
    stopTimer();

    // Disable all buttons
    const buttons = answersGrid.querySelectorAll('.answer-btn');
    buttons.forEach(function (btn) {
      btn.disabled = true;
    });

    if (isCorrect) {
      clickedBtn.classList.add('correct');
      state.score++;
      scoreValue.textContent = state.score;
    } else {
      clickedBtn.classList.add('wrong');
      // Highlight the correct answer
      buttons.forEach(function (btn) {
        if (btn.dataset.correct === 'true') {
          btn.classList.add('correct');
        }
      });
    }

    setTimeout(advance, FEEDBACK_DELAY);
  }

  function handleTimeout() {
    state.answered = true;
    stopTimer();

    const buttons = answersGrid.querySelectorAll('.answer-btn');
    buttons.forEach(function (btn) {
      btn.disabled = true;
      if (btn.dataset.correct === 'true') {
        btn.classList.add('correct');
      }
    });

    setTimeout(advance, FEEDBACK_DELAY);
  }

  function advance() {
    state.currentIndex++;
    if (state.currentIndex < state.questions.length) {
      showQuestion();
    } else {
      showResults();
    }
  }

  // --- Results ---
  async function showResults() {
    const total = state.questions.length;
    const pct = Math.round((state.score / total) * 100);

    finalScore.textContent = state.score + '/' + total;
    finalPercentage.textContent = pct + '%';

    showScreen(resultsScreen);

    // Submit score
    try {
      await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: state.playerName, score: state.score }),
      });
    } catch (_) {
      // Score submission failed, not critical
    }

    // Load leaderboard
    try {
      const res = await fetch('/api/leaderboard');
      if (!res.ok) throw new Error('Failed to fetch leaderboard');
      const leaders = await res.json();
      renderLeaderboard(leaders);
    } catch (_) {
      clearChildren(leaderboardBody);
      var tr = document.createElement('tr');
      var td = document.createElement('td');
      td.setAttribute('colspan', '3');
      td.style.textAlign = 'center';
      td.style.color = '#8892b0';
      td.textContent = 'Could not load leaderboard';
      tr.appendChild(td);
      leaderboardBody.appendChild(tr);
    }
  }

  function renderLeaderboard(leaders) {
    clearChildren(leaderboardBody);
    leaders.forEach(function (entry, idx) {
      var tr = document.createElement('tr');
      if (entry.name === state.playerName && entry.score === state.score) {
        tr.className = 'highlight';
      }

      var tdRank = document.createElement('td');
      tdRank.className = 'rank-col';
      tdRank.textContent = idx + 1;

      var tdName = document.createElement('td');
      tdName.textContent = entry.name;

      var tdScore = document.createElement('td');
      tdScore.textContent = entry.score;

      tr.appendChild(tdRank);
      tr.appendChild(tdName);
      tr.appendChild(tdScore);
      leaderboardBody.appendChild(tr);
    });
  }

  function resetGame() {
    state.questions = [];
    state.currentIndex = 0;
    state.score = 0;
    state.playerName = '';
    state.answered = false;
    playerNameInput.value = '';
    startBtn.textContent = 'Start Game';
    startBtn.disabled = true;
    showScreen(welcomeScreen);
  }
})();
