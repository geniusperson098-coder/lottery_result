// Saurav Lucky Lottery — Real-Time BST (UTC+6:00) Draw Timer & Result Portal
(function () {
  "use strict";

  // Bhutan Standard Time (BST) is UTC+6:00 with no DST
  const BST_OFFSET_MINUTES = 6 * 60;
  const DRAW_HOUR_BST = 16; // 04:30 PM BST
  const DRAW_MINUTE_BST = 30;

  // Reference anchor: Draw #69 was on 29 December, 2026 (matches official portal numbering)
  const ANCHOR_DATE_UTC_MS = Date.UTC(2026, 11, 29);
  const ANCHOR_DRAW_NO = 69;

  const MONTHS_UPPER = [
    "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
    "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
  ];

  const MONTHS_SHORT = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  // Sample archived result datasets
  const DRAWS_DATA = {
    0: {
      firstPrize: "SL-749281",
      secondPrize: ["24819", "60374", "88125"],
      thirdPrize: ["11290", "34912", "57204", "78341"],
      fourthPrize: ["0418", "1294", "2057", "3182", "4509", "5376", "6123", "7480", "8291", "9645"],
      fifthPrize: [
        "0832", "1670", "2419", "3705", "4921",
        "5840", "6638", "7194", "8503", "9217",
        "0954", "1842", "2768", "3910", "4683"
      ]
    },
    "-1": {
      firstPrize: "SL-518394",
      secondPrize: ["19304", "47281", "92056"],
      thirdPrize: ["05418", "28673", "63902", "81455"],
      fourthPrize: ["0271", "1589", "2840", "3964", "4112", "5628", "6893", "7315", "8407", "9152"],
      fifthPrize: [
        "0615", "1348", "2190", "3527", "4806",
        "5293", "6471", "7882", "8139", "9504",
        "0743", "1926", "2581", "3419", "4270"
      ]
    },
    "-2": {
      firstPrize: "SL-883106",
      secondPrize: ["31047", "55918", "76432"],
      thirdPrize: ["14082", "39751", "52164", "94830"],
      fourthPrize: ["0935", "1742", "2368", "3051", "4497", "5120", "6584", "7709", "8613", "9328"],
      fifthPrize: [
        "0341", "1185", "2074", "3298", "4512",
        "5764", "6209", "7536", "8941", "9780",
        "0519", "1463", "2895", "3847", "4902"
      ]
    }
  };

  // DOM Elements
  const drawHeadingEl = document.getElementById("drawHeading");
  const scheduleTitleEl = document.getElementById("scheduleTitle");
  const resultStatusBadgeEl = document.getElementById("resultStatusBadge");
  const liveBstClockEl = document.getElementById("liveBstClock");
  const hoursValEl = document.getElementById("hoursVal");
  const minutesValEl = document.getElementById("minutesVal");
  const secondsValEl = document.getElementById("secondsVal");
  const scheduleNoteEl = document.getElementById("scheduleNote");
  const timerBoxes = document.querySelectorAll(".timer-box");

  const resultsTitleEl = document.getElementById("resultsTitle");
  const sheetMetaEl = document.getElementById("sheetMeta");
  const firstPrizeEl = document.getElementById("firstPrizeNum");
  const secondPrizeEl = document.getElementById("secondPrizeNums");
  const thirdPrizeEl = document.getElementById("thirdPrizeNums");
  const fourthPrizeEl = document.getElementById("fourthPrizeNums");
  const fifthPrizeEl = document.getElementById("fifthPrizeNums");
  const sheetPublishedTimeEl = document.getElementById("sheetPublishedTime");

  const archiveTabs = document.querySelectorAll(".archive-tab");
  const downloadSheetBtn = document.getElementById("downloadSheetBtn");
  const printSheetBtn = document.getElementById("printSheetBtn");
  const navResultEl = document.getElementById("navResult");
  const navDownloadEl = document.getElementById("navDownload");
  const toastEl = document.getElementById("toast");

  let lastSecond = -1;
  let currentOffset = 0;

  function pad(num) {
    return String(num).padStart(2, "0");
  }

  function getBstParts(nowMs) {
    const bstDate = new Date(nowMs + BST_OFFSET_MINUTES * 60 * 1000);
    return {
      year: bstDate.getUTCFullYear(),
      month: bstDate.getUTCMonth(),
      day: bstDate.getUTCDate(),
      hour: bstDate.getUTCHours(),
      minute: bstDate.getUTCMinutes(),
      second: bstDate.getUTCSeconds()
    };
  }

  function getDrawNumberForDate(year, month, day) {
    const targetUtcMs = Date.UTC(year, month, day);
    const diffDays = Math.round((targetUtcMs - ANCHOR_DATE_UTC_MS) / 86400000);
    return ANCHOR_DRAW_NO + diffDays;
  }

  function formatBstClock(parts) {
    const period = parts.hour >= 12 ? "PM" : "AM";
    const hour12 = parts.hour % 12 || 12;
    return `BST: ${pad(hour12)}:${pad(parts.minute)}:${pad(parts.second)} ${period}`;
  }

  function getDateFromOffset(offsetDays) {
    const nowBst = getBstParts(Date.now());
    const baseUtc = Date.UTC(nowBst.year, nowBst.month, nowBst.day + offsetDays);
    const d = new Date(baseUtc);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth(),
      day: d.getUTCDate()
    };
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2600);
  }

  function renderCountdown() {
    const nowMs = Date.now();
    const bst = getBstParts(nowMs);

    // Target 04:30:00 PM BST today
    let targetUtcMs =
      Date.UTC(bst.year, bst.month, bst.day, DRAW_HOUR_BST, DRAW_MINUTE_BST, 0) -
      BST_OFFSET_MINUTES * 60 * 1000;

    const todayDrawNo = getDrawNumberForDate(bst.year, bst.month, bst.day);
    let displayDate = { year: bst.year, month: bst.month, day: bst.day };
    let displayDrawNo = todayDrawNo;
    let isPublishedForToday = false;

    if (nowMs >= targetUtcMs) {
      // Today's 04:30 PM BST draw has already been published; count down to tomorrow's draw
      isPublishedForToday = true;
      targetUtcMs += 86400000;
      const tomorrowBst = getBstParts(targetUtcMs);
      displayDate = { year: tomorrowBst.year, month: tomorrowBst.month, day: tomorrowBst.day };
    }

    const diffMs = Math.max(0, targetUtcMs - nowMs);
    const totalSeconds = Math.floor(diffMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    // Update live digits smoothly with exact real-time clock sync
    hoursValEl.textContent = pad(hours);
    minutesValEl.textContent = pad(minutes);
    secondsValEl.textContent = pad(seconds);

    if (seconds !== lastSecond) {
      lastSecond = seconds;
      timerBoxes.forEach((box) => box.classList.add("tick"));
      setTimeout(() => {
        timerBoxes.forEach((box) => box.classList.remove("tick"));
      }, 220);
    }

    // Update live BST clock
    liveBstClockEl.textContent = formatBstClock(bst);

    // Update headings and status badge
    if (isPublishedForToday) {
      drawHeadingEl.textContent = `DRAW NO-${todayDrawNo} • ${bst.day} ${MONTHS_UPPER[bst.month]}, ${bst.year}`;
      scheduleTitleEl.textContent = `SAURAV LUCKY 04:30 PM BST DRAW #${todayDrawNo}`;
      resultStatusBadgeEl.textContent = "Result Published";
      resultStatusBadgeEl.classList.remove("is-waiting");
      scheduleNoteEl.textContent = `Next draw (#${todayDrawNo + 1}) opens tomorrow at 04:30 PM BST`;
    } else {
      drawHeadingEl.textContent = `DRAW NO-${displayDrawNo} • ${displayDate.day} ${MONTHS_UPPER[displayDate.month]}, ${displayDate.year}`;
      scheduleTitleEl.textContent = `SAURAV LUCKY 04:30 PM BST DRAW #${displayDrawNo}`;
      resultStatusBadgeEl.textContent = "Live Countdown";
      resultStatusBadgeEl.classList.add("is-waiting");
      scheduleNoteEl.textContent = "Daily draws are published live at 04:30 PM BST";
    }
  }

  function renderResultSheet(offsetDays) {
    currentOffset = offsetDays;
    const key = String(offsetDays);
    const data = DRAWS_DATA[key] || DRAWS_DATA[0];

    // If before today's draw, published draws step back by 1 day so tabs never duplicate
    const nowMs = Date.now();
    const bst = getBstParts(nowMs);
    const todayDrawUtc =
      Date.UTC(bst.year, bst.month, bst.day, DRAW_HOUR_BST, DRAW_MINUTE_BST, 0) -
      BST_OFFSET_MINUTES * 60 * 1000;
    const isBeforeTodayDraw = nowMs < todayDrawUtc;
    const baseShift = isBeforeTodayDraw ? -1 : 0;

    if (resultsTitleEl) {
      resultsTitleEl.textContent = isBeforeTodayDraw ? "LATEST DRAW RESULT" : "TODAY’S DRAW RESULT";
    }

    const sheetDate = getDateFromOffset(baseShift + offsetDays);
    const drawNo = getDrawNumberForDate(sheetDate.year, sheetDate.month, sheetDate.day);

    sheetMetaEl.textContent = `DRAW NO. ${drawNo} • ${sheetDate.day} ${MONTHS_UPPER[sheetDate.month]} ${sheetDate.year} • 04:30 PM BST`;
    firstPrizeEl.textContent = data.firstPrize;

    secondPrizeEl.innerHTML = data.secondPrize.map((n) => `<span>${n}</span>`).join("");
    thirdPrizeEl.innerHTML = data.thirdPrize.map((n) => `<span>${n}</span>`).join("");
    fourthPrizeEl.innerHTML = data.fourthPrize.map((n) => `<span>${n}</span>`).join("");
    fifthPrizeEl.innerHTML = data.fifthPrize.map((n) => `<span>${n}</span>`).join("");
    sheetPublishedTimeEl.textContent = `Published: ${sheetDate.day} ${MONTHS_SHORT[sheetDate.month]}, 04:30 PM BST`;

    // Sync archive tab labels with unique consecutive published draws
    const latestTab = document.querySelector('.archive-tab[data-offset="0"]');
    const prev1Tab = document.querySelector('.archive-tab[data-offset="-1"]');
    const prev2Tab = document.querySelector('.archive-tab[data-offset="-2"]');
    const d0 = getDateFromOffset(baseShift);
    const d1 = getDateFromOffset(baseShift - 1);
    const d2 = getDateFromOffset(baseShift - 2);

    if (latestTab) latestTab.textContent = `Latest (#${getDrawNumberForDate(d0.year, d0.month, d0.day)})`;
    if (prev1Tab) prev1Tab.textContent = `Draw #${getDrawNumberForDate(d1.year, d1.month, d1.day)} (${d1.day} ${MONTHS_SHORT[d1.month]})`;
    if (prev2Tab) prev2Tab.textContent = `Draw #${getDrawNumberForDate(d2.year, d2.month, d2.day)} (${d2.day} ${MONTHS_SHORT[d2.month]})`;
  }

  function downloadResultImage() {
    const key = String(currentOffset);
    const data = DRAWS_DATA[key] || DRAWS_DATA[0];
    const meta = sheetMetaEl.textContent;

    const canvas = document.createElement("canvas");
    canvas.width = 992;
    canvas.height = 1403; // Crisp A4 aspect ratio
    const ctx = canvas.getContext("2d");

    // Cream A4 paper background
    ctx.fillStyle = "#fdfbf4";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer & inner borders
    ctx.strokeStyle = "#0e3d28";
    ctx.lineWidth = 10;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);
    ctx.strokeStyle = "#c9a13b";
    ctx.lineWidth = 3;
    ctx.strokeRect(52, 52, canvas.width - 104, canvas.height - 104);

    // Header
    ctx.fillStyle = "#9e1e22";
    ctx.font = "bold 20px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("OFFICIAL DAILY RESULT SHEET  •  18+ ONLY", canvas.width / 2, 118);

    ctx.fillStyle = "#0e3d28";
    ctx.font = "bold 46px Georgia, serif";
    ctx.fillText("SAURAV LUCKY LOTTERY", canvas.width / 2, 178);

    ctx.fillStyle = "#36473f";
    ctx.font = "bold 22px Arial, sans-serif";
    ctx.fillText(meta, canvas.width / 2, 222);

    // Divider
    ctx.strokeStyle = "#0e3d28";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(90, 250);
    ctx.lineTo(canvas.width - 90, 250);
    ctx.stroke();

    // 1st Prize Banner
    ctx.fillStyle = "#0d3a26";
    ctx.fillRect(90, 286, canvas.width - 180, 128);
    ctx.fillStyle = "#f8e39a";
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText("1ST PRIZE BUMPER — NU. 10,00,000/-", canvas.width / 2, 332);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px Arial, sans-serif";
    ctx.fillText(data.firstPrize, canvas.width / 2, 392);

    function drawBoxSection(title, nums, startY, cols, rowHeight) {
      ctx.fillStyle = "#e9efe9";
      ctx.fillRect(90, startY, canvas.width - 180, 46);
      ctx.strokeStyle = "#c5d1ca";
      ctx.lineWidth = 2;
      ctx.strokeRect(90, startY, canvas.width - 180, 46);

      ctx.fillStyle = "#0e3d28";
      ctx.font = "bold 20px Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(title, 114, startY + 30);

      const boxHeight = Math.ceil(nums.length / cols) * rowHeight + 28;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(90, startY + 46, canvas.width - 180, boxHeight);
      ctx.strokeRect(90, startY + 46, canvas.width - 180, boxHeight);

      const colW = (canvas.width - 220) / cols;
      ctx.fillStyle = "#14241d";
      ctx.font = "bold 28px Arial, sans-serif";
      ctx.textAlign = "center";

      nums.forEach((n, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const x = 110 + c * colW + colW / 2;
        const y = startY + 46 + 48 + r * rowHeight;
        ctx.fillText(n, x, y);
      });

      return startY + 46 + boxHeight + 28;
    }

    let y = 448;
    y = drawBoxSection("2ND PRIZE — NU. 50,000/-", data.secondPrize, y, 3, 64);
    y = drawBoxSection("3RD PRIZE — NU. 10,000/-", data.thirdPrize, y, 4, 64);
    y = drawBoxSection("4TH PRIZE — NU. 1,000/- (LAST 4 DIGITS)", data.fourthPrize, y, 5, 58);
    y = drawBoxSection("5TH PRIZE — NU. 500/- (LAST 4 DIGITS)", data.fifthPrize, y, 5, 58);

    // Footer
    ctx.strokeStyle = "#95a89d";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(90, 1218);
    ctx.lineTo(canvas.width - 90, 1218);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#4f6058";
    ctx.font = "18px Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Verify winning numbers with the official gazette before claiming prizes.", 90, 1265);
    ctx.fillText("Prize claims must be submitted within 30 days of the draw date.", 90, 1296);

    ctx.fillStyle = "#0e3d28";
    ctx.font = "bold 20px Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("Authorised Signatory", canvas.width - 90, 1272);
    ctx.fillStyle = "#5a6d64";
    ctx.font = "17px Arial, sans-serif";
    ctx.fillText("Saurav Lucky Lottery • Official Result Portal", canvas.width - 90, 1300);

    const link = document.createElement("a");
    link.download = `Saurav-Lucky-Lottery-Result.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();

    showToast("Official A4 result sheet downloaded!");
  }

  // Event Listeners
  archiveTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      archiveTabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");
      renderResultSheet(Number(tab.dataset.offset));
    });
  });

  downloadSheetBtn.addEventListener("click", downloadResultImage);
  navDownloadEl.addEventListener("click", downloadResultImage);
  printSheetBtn.addEventListener("click", () => window.print());

  navResultEl.addEventListener("click", () => {
    navResultEl.classList.add("is-active");
  });

  // Initial render + drift-free real-time sync aligned to exact wall-clock seconds
  renderCountdown();
  renderResultSheet(0);

  function startExactSecondLoop() {
    const msToNextSecond = 1000 - (Date.now() % 1000);
    setTimeout(() => {
      renderCountdown();
      startExactSecondLoop();
    }, msToNextSecond + 5);
  }
  startExactSecondLoop();
})();
