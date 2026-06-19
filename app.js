// PrepMaster English - Application Logic

document.addEventListener("DOMContentLoaded", () => {
  // --- STATE ---
  let apiKey = localStorage.getItem("gemini_api_key") || "";
  let activeModel = "models/gemini-1.5-flash"; // Default fallback
  let wpm = 130;
  
  // Multi-presentation repository
  let presentations = [];
  let currentPresentationId = "default";
  
  // Timer & Rehearsal
  let timerInterval = null;
  let elapsedTime = 0;
  let timerRunning = false;
  let targetTimeSeconds = 300; // Updated based on estimated time of the script
  
  // Presentation Slides
  let currentSlideIndex = 0;
  let slides = [];
  
  // Rehearsal Transitions & Recording
  let transitions = []; // stores [{ slideIndex: X, start: T_start, end: T_end }]
  let mediaRecorder = null;
  let audioChunks = [];
  let recordingUrl = null; // object URL of the complete rehearsal recording
  let activeReviewAudio = null; // currently playing review audio instance

  // Active Word lookup context
  let activeWordElement = null;

  // --- DOM ELEMENTS ---
  const editorKor = document.getElementById("editor-kor");
  const editorEng = document.getElementById("editor-eng");
  const previewEng = document.getElementById("preview-eng");
  
  const charCountKor = document.getElementById("char-count-kor");
  const wordCountEng = document.getElementById("word-count-eng");
  const estimatedTimeDisplay = document.getElementById("estimated-time");
  const longSentenceIndicator = document.getElementById("long-sentence-indicator");
  
  const wpmSlider = document.getElementById("wpm-slider");
  const wpmValue = document.getElementById("wpm-value");
  
  // Navigation Tabs (English Edit / Preview)
  const tabEngEdit = document.getElementById("tab-eng-edit");
  const tabEngPreview = document.getElementById("tab-eng-preview");
  
  // Buttons
  const btnTranslate = document.getElementById("btn-translate");
  const btnPolish = document.getElementById("btn-polish");
  const btnClearKor = document.getElementById("btn-clear-kor");
  const btnSettings = document.getElementById("btn-settings");
  const btnStartPractice = document.getElementById("btn-start-practice");
  
  // Multi-presentation elements
  const btnCreatePresentation = document.getElementById("btn-create-presentation");
  const presentationListContainer = document.getElementById("presentation-list");
  
  // Settings Modal
  const settingsModal = document.getElementById("settings-modal");
  const btnCloseSettings = document.getElementById("btn-close-settings");
  const btnCancelSettings = document.getElementById("btn-cancel-settings");
  const btnSaveSettings = document.getElementById("btn-save-settings");
  const inputApiKey = document.getElementById("input-api-key");
  
  // Practice Rehearsal overlay
  const practiceOverlay = document.getElementById("practice-overlay");
  const btnClosePractice = document.getElementById("btn-close-practice");
  const currentPracticeBadge = document.getElementById("current-practice-badge");
  
  // Practice Rehearsal controls
  const timerDisplay = document.getElementById("timer-display");
  const btnPracticeStart = document.getElementById("btn-practice-start");
  const btnPracticeComplete = document.getElementById("btn-practice-complete");
  const recordingPulse = document.getElementById("recording-pulse");
  const practiceProgressBar = document.getElementById("practice-progress-bar");
  
  // Practice Rehearsal viewports
  const viewCuecard = document.getElementById("view-cuecard");
  const viewReview = document.getElementById("view-review");
  const cueCardContent = document.getElementById("cue-card-content");
  const currentSlideNum = document.getElementById("current-slide-num");
  const totalSlideNum = document.getElementById("total-slide-num");
  const btnPrevSlide = document.getElementById("btn-prev-slide");
  const btnNextSlide = document.getElementById("btn-next-slide");
  
  // Review View elements
  const reviewTotalTime = document.getElementById("review-total-time");
  const reviewSentencesContainer = document.getElementById("review-sentences-container");
  const btnExitReview = document.getElementById("btn-exit-review");
  
  // Dictionary Tooltip
  const dictTooltip = document.getElementById("dict-tooltip");
  const tooltipWordTitle = document.getElementById("tooltip-word-title");
  const tooltipTtsBtn = document.getElementById("tooltip-tts-btn");
  const tooltipPos = document.getElementById("tooltip-pos");
  const tooltipDefinition = document.getElementById("tooltip-definition");
  const tooltipExample = document.getElementById("tooltip-example");
  
  // Side phrases container
  const phrasesContainer = document.getElementById("phrases-container");

  // --- INITIALIZATION ---
  initPresentations();
  loadPhrases();
  
  if (apiKey) {
    inputApiKey.value = apiKey;
  }

  // --- EVENT LISTENERS ---
  
  // Realtime editors listeners (update current presentation object & auto-save)
  editorKor.addEventListener("input", () => {
    updateActiveScript("kor", editorKor.value);
    calculateStats();
  });
  
  editorEng.addEventListener("input", () => {
    updateActiveScript("eng", editorEng.value);
    calculateStats();
  });
  
  btnClearKor.addEventListener("click", () => {
    if (confirm("한국어 초안 대본을 모두 지우시겠습니까?")) {
      editorKor.value = "";
      updateActiveScript("kor", "");
      calculateStats();
    }
  });

  // Presentation folder creation
  btnCreatePresentation.addEventListener("click", () => {
    const name = prompt("새 발표의 이름을 입력해 주세요 (예: 3월 철학 발표):");
    if (name && name.trim()) {
      createNewPresentation(name.trim());
    }
  });

  // WPM control
  wpmSlider.addEventListener("input", (e) => {
    wpm = parseInt(e.target.value);
    wpmValue.textContent = `${wpm} WPM`;
    calculateStats();
  });

  // Sub-tabs in English editor: Edit Mode vs Preview Mode
  tabEngEdit.addEventListener("click", () => {
    tabEngEdit.classList.add("active");
    tabEngPreview.classList.remove("active");
    editorEng.classList.remove("hidden");
    previewEng.classList.add("hidden");
    closeTooltip();
  });
  
  tabEngPreview.addEventListener("click", () => {
    tabEngEdit.classList.remove("active");
    tabEngPreview.classList.add("active");
    editorEng.classList.add("hidden");
    previewEng.classList.remove("hidden");
    renderInteractivePreview();
  });

  // Settings Modal logic
  btnSettings.addEventListener("click", () => {
    settingsModal.classList.add("active");
  });
  
  btnCloseSettings.addEventListener("click", () => settingsModal.classList.remove("active"));
  btnCancelSettings.addEventListener("click", () => settingsModal.classList.remove("active"));
  
  btnSaveSettings.addEventListener("click", () => {
    let key = inputApiKey.value.trim();
    // Remove accidental surrounding quotes or template markers
    key = key.replace(/^["'`]|["'`]$/g, '').trim();
    
    if (!key) {
      if (confirm("API 키를 빈 상태로 저장하시겠습니까? 번역 및 AI 사전 기능을 사용할 수 없게 됩니다.")) {
        apiKey = "";
        localStorage.removeItem("gemini_api_key");
        settingsModal.classList.remove("active");
      }
    } else {
      // Validate key format (Gemini API keys typically start with AIzaSy)
      if (!key.startsWith("AIzaSy")) {
        if (!confirm("입력하신 키가 일반적인 구글 API 키 형식('AIzaSy'로 시작)과 다릅니다. 그래도 저장하시겠습니까?")) {
          return;
        }
      }
      apiKey = key;
      localStorage.setItem("gemini_api_key", apiKey);
      resolveBestModel();
      alert("API 키가 안전하게 로컬 저장소에 등록되었습니다!");
      settingsModal.classList.remove("active");
    }
  });

  // Closing settings modal on overlay click
  settingsModal.addEventListener("click", (e) => {
    if (e.target === settingsModal) {
      settingsModal.classList.remove("active");
    }
  });

  // Gemini API actions (Translate & Polish)
  btnTranslate.addEventListener("click", () => {
    const text = editorKor.value.trim();
    if (!text) {
      alert("한국어 초안 대본에 텍스트를 입력해 주세요.");
      return;
    }
    if (!apiKey) {
      alert("AI 번역을 위해서는 구글 Gemini API 키 설정이 필요합니다. 설정창을 열어주세요.");
      settingsModal.classList.add("active");
      return;
    }
    
    translateText(text);
  });
  
  btnPolish.addEventListener("click", () => {
    const text = editorEng.value.trim();
    if (!text) {
      alert("다듬을 영어 대본이 없습니다. 영어 대본을 입력하거나 AI 번역을 먼저 진행해 주세요.");
      return;
    }
    if (!apiKey) {
      alert("AI 첨삭을 위해서는 구글 Gemini API 키 설정이 필요합니다. 설정창을 열어주세요.");
      settingsModal.classList.add("active");
      return;
    }
    
    polishText(text);
  });

  // Rehearsal practice overlay toggle
  btnStartPractice.addEventListener("click", () => {
    const text = editorEng.value.trim();
    if (!text) {
      alert("연습을 시작하려면 먼저 영어 대본을 완성해 주세요.");
      return;
    }
    
    openPracticeMode(text);
  });
  
  btnClosePractice.addEventListener("click", () => {
    if (timerRunning) {
      if (!confirm("현재 리허설이 진행 중입니다. 연습을 중단하고 나가시겠습니까? (녹음본이 유실됩니다.)")) {
        return;
      }
    }
    closePracticeMode();
  });

  // Integrated Rehearsal Control buttons
  btnPracticeStart.addEventListener("click", startRehearsal);
  btnPracticeComplete.addEventListener("click", completeRehearsal);
  btnExitReview.addEventListener("click", closePracticeMode);

  // Practice Rehearsal navigation (Cue cards)
  btnPrevSlide.addEventListener("click", () => navigateSlide(-1));
  btnNextSlide.addEventListener("click", () => navigateSlide(1));

  // Rehearsal keyboard shortcuts
  window.addEventListener("keydown", handleGlobalShortcuts);

  // Tooltip close on document click
  document.addEventListener("mousedown", (e) => {
    if (dictTooltip.classList.contains("active") && 
        !dictTooltip.contains(e.target) && 
        !(activeWordElement && activeWordElement.contains(e.target))) {
      closeTooltip();
    }
  });

  // --- LOGIC FUNCTIONS: MULTI-PRESENTATION ---

  function initPresentations() {
    try {
      const saved = localStorage.getItem("ku_presentations");
      const activeId = localStorage.getItem("ku_current_presentation_id");
      
      if (saved) {
        presentations = JSON.parse(saved);
      }
      
      if (presentations.length === 0) {
        // Init with default presentation
        presentations = [
          {
            id: "default",
            title: "기본 발표",
            scriptKor: "",
            scriptEng: ""
          }
        ];
        localStorage.setItem("ku_presentations", JSON.stringify(presentations));
      }
      
      if (activeId && presentations.some(p => p.id === activeId)) {
        currentPresentationId = activeId;
      } else {
        currentPresentationId = presentations[0].id;
        localStorage.setItem("ku_current_presentation_id", currentPresentationId);
      }
      
      renderPresentationsList();
      loadCurrentPresentation();
      
      if (apiKey) {
        resolveBestModel();
      }
    } catch (e) {
      console.error("Failed to load presentations from storage:", e);
    }
  }

  function loadCurrentPresentation() {
    const pres = presentations.find(p => p.id === currentPresentationId) || presentations[0];
    currentPresentationId = pres.id;
    localStorage.setItem("ku_current_presentation_id", currentPresentationId);
    
    editorKor.value = pres.scriptKor || "";
    editorEng.value = pres.scriptEng || "";
    
    calculateStats();
    
    // Reset tabs
    tabEngEdit.click();
  }

  function updateActiveScript(type, text) {
    const idx = presentations.findIndex(p => p.id === currentPresentationId);
    if (idx !== -1) {
      if (type === "kor") {
        presentations[idx].scriptKor = text;
      } else {
        presentations[idx].scriptEng = text;
      }
      localStorage.setItem("ku_presentations", JSON.stringify(presentations));
    }
  }

  function renderPresentationsList() {
    presentationListContainer.innerHTML = "";
    
    presentations.forEach((p) => {
      const item = document.createElement("div");
      item.className = `presentation-item ${p.id === currentPresentationId ? 'active' : ''}`;
      
      const titleSpan = document.createElement("span");
      titleSpan.className = "presentation-title-text";
      titleSpan.textContent = p.title;
      titleSpan.title = p.title;
      titleSpan.addEventListener("click", () => {
        if (p.id !== currentPresentationId) {
          currentPresentationId = p.id;
          localStorage.setItem("ku_current_presentation_id", currentPresentationId);
          renderPresentationsList();
          loadCurrentPresentation();
        }
      });
      
      item.appendChild(titleSpan);
      
      // Delete button (only show if we have more than 1 presentation)
      if (presentations.length > 1) {
        const delBtn = document.createElement("button");
        delBtn.className = "presentation-delete-btn";
        delBtn.innerHTML = "&times;";
        delBtn.title = "발표 삭제";
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (confirm(`'${p.title}' 발표 대본을 영구적으로 삭제하시겠습니까?`)) {
            deletePresentation(p.id);
          }
        });
        item.appendChild(delBtn);
      }
      
      presentationListContainer.appendChild(item);
    });
  }

  function createNewPresentation(title) {
    const newId = "pres_" + Date.now();
    const newPres = {
      id: newId,
      title: title,
      scriptKor: "",
      scriptEng: ""
    };
    
    presentations.push(newPres);
    localStorage.setItem("ku_presentations", JSON.stringify(presentations));
    
    currentPresentationId = newId;
    localStorage.setItem("ku_current_presentation_id", currentPresentationId);
    
    renderPresentationsList();
    loadCurrentPresentation();
  }

  function deletePresentation(id) {
    const idx = presentations.findIndex(p => p.id === id);
    if (idx !== -1) {
      presentations.splice(idx, 1);
      localStorage.setItem("ku_presentations", JSON.stringify(presentations));
      
      if (currentPresentationId === id) {
        currentPresentationId = presentations[0].id;
        localStorage.setItem("ku_current_presentation_id", currentPresentationId);
      }
      
      renderPresentationsList();
      loadCurrentPresentation();
    }
  }

  // --- GENERAL METRICS ---

  // Calculate and update script metrics
  function calculateStats() {
    // Korean Draft
    const korText = editorKor.value;
    charCountKor.textContent = korText.length.toLocaleString();
    
    // English Draft
    const engText = editorEng.value.trim();
    const words = engText === "" ? 0 : engText.split(/\s+/).length;
    wordCountEng.textContent = words.toLocaleString();
    
    // Duration estimation: mins = words / WPM
    const durationSeconds = words === 0 ? 0 : Math.round((words / wpm) * 60);
    const displayMins = Math.floor(durationSeconds / 60);
    const displaySecs = durationSeconds % 60;
    estimatedTimeDisplay.textContent = `${displayMins}분 ${displaySecs < 10 ? '0' + displaySecs : displaySecs}초`;
    
    // Set target time based on estimated speaking speed
    targetTimeSeconds = durationSeconds > 0 ? durationSeconds : 300;
    
    // Sentence length analysis: warning if a sentence exceeds 25 words
    const sentences = engText.split(/[.!?]+\s+/);
    let hasLongSentence = false;
    if (engText !== "") {
      for (const sent of sentences) {
        if (sent.trim().split(/\s+/).length > 25) {
          hasLongSentence = true;
          break;
        }
      }
    }
    
    if (hasLongSentence) {
      longSentenceIndicator.classList.remove("hidden");
    } else {
      longSentenceIndicator.classList.add("hidden");
    }
  }

  // Load and render side phrases dictionary
  function loadPhrases() {
    if (!window.presentationPhrases) return;
    
    phrasesContainer.innerHTML = "";
    
    window.presentationPhrases.forEach((cat) => {
      const catDiv = document.createElement("div");
      catDiv.className = "phrase-category";
      
      const header = document.createElement("div");
      header.className = "category-header";
      header.textContent = cat.category;
      catDiv.appendChild(header);
      
      cat.items.forEach((item) => {
        const itemDiv = document.createElement("div");
        itemDiv.className = "phrase-item";
        
        const enSpan = document.createElement("div");
        enSpan.className = "phrase-en";
        enSpan.textContent = item.english;
        itemDiv.appendChild(enSpan);
        
        const koSpan = document.createElement("div");
        koSpan.className = "phrase-ko";
        koSpan.textContent = item.korean;
        itemDiv.appendChild(koSpan);
        
        // Click action: Insert phrase into active editor, or copy to clipboard
        itemDiv.addEventListener("click", () => {
          insertPhrase(item.english);
        });
        
        catDiv.appendChild(itemDiv);
      });
      
      phrasesContainer.appendChild(catDiv);
    });
  }

  // Insert text at cursor position in active editor
  function insertPhrase(phraseText) {
    const activeEl = document.activeElement;
    if (activeEl === editorKor || activeEl === editorEng) {
      const start = activeEl.selectionStart;
      const end = activeEl.selectionEnd;
      const text = activeEl.value;
      activeEl.value = text.substring(0, start) + phraseText + text.substring(end);
      activeEl.selectionStart = activeEl.selectionEnd = start + phraseText.length;
      activeEl.focus();
      calculateStats();
      updateActiveScript(activeEl === editorKor ? "kor" : "eng", activeEl.value);
    } else {
      // Fallback: Copy to clipboard
      navigator.clipboard.writeText(phraseText).then(() => {
        // Simple visual feedback
        const tip = document.createElement("div");
        tip.style.position = "fixed";
        tip.style.bottom = "20px";
        tip.style.left = "50%";
        tip.style.transform = "translateX(-50%)";
        tip.style.background = "var(--primary)";
        tip.style.color = "white";
        tip.style.padding = "8px 16px";
        tip.style.borderRadius = "20px";
        tip.style.fontSize = "0.8rem";
        tip.style.zIndex = "99999";
        tip.style.boxShadow = "var(--shadow-lg)";
        tip.textContent = "영어 표현이 클립보드에 복사되었습니다!";
        document.body.appendChild(tip);
        setTimeout(() => tip.remove(), 2000);
      });
    }
  }

  // --- GEMINI AI CONNECTOR & ERROR HANDLERS ---

  // AI Translation using Gemini API
  async function translateText(korText) {
    btnTranslate.disabled = true;
    btnTranslate.textContent = "AI 번역 진행 중...";
    
    const systemPrompt = "You are an expert English translator. Translate the provided Korean academic presentation draft into natural, fluent, and clear English suitable for college presentations. Maintain all paragraph structures and line breaks. Deliver ONLY the translated English text, without comments, explanations, or quotes.";
    
    try {
      const responseText = await callGeminiAPI(korText, systemPrompt);
      if (responseText) {
        editorEng.value = responseText.trim();
        updateActiveScript("eng", editorEng.value);
        calculateStats();
        // Visual switch to edit tab
        tabEngEdit.click();
        alert("성공적으로 영문 번역이 완료되었습니다!");
      }
    } catch (err) {
      handleApiError(err, "AI 번역");
    } finally {
      btnTranslate.disabled = false;
      btnTranslate.textContent = "영문으로 번역하기 (AI) \u2192";
    }
  }

  // AI Academic Polishing using Gemini API
  async function polishText(engText) {
    btnPolish.disabled = true;
    btnPolish.textContent = "AI 다듬는 중...";
    
    const systemPrompt = "You are a professional university presentation consultant. Improve the following English draft by correcting grammatical issues, enhancing logical cohesion, and suggesting slightly more advanced, academic, and rhetorical expressions appropriate for college-level presentations. Keep the original structure and paragraph separation. Deliver ONLY the polished English text without comments, explanations, or labels.";
    
    try {
      const responseText = await callGeminiAPI(engText, systemPrompt);
      if (responseText) {
        editorEng.value = responseText.trim();
        updateActiveScript("eng", editorEng.value);
        calculateStats();
        alert("학술용 번역 및 첨삭이 완료되었습니다!");
      }
    } catch (err) {
      handleApiError(err, "AI 첨삭");
    } finally {
      btnPolish.disabled = false;
      btnPolish.textContent = "학술적 톤으로 다듬기 (AI)";
    }
  }

  // Centralized Gemini API Error Handler
  function handleApiError(err, actionName) {
    console.error(err);
    let userMsg = `${actionName} 중 오류가 발생했습니다.\n\n`;
    
    const errMsg = err.message || "";
    
    if (errMsg.includes("Failed to fetch")) {
      userMsg += `🚨 [네트워크 연결 오류 / CORS 차단]\n- 브라우저가 구글 API 서버로 데이터를 요청하지 못했습니다.\n- 현재 브라우저 주소창의 주소가 'http://localhost:8000'인지 반드시 확인해 주세요.\n- 만약 'file:///'로 시작하는 경우, 터미널(서버)이 꺼졌거나 잘못 연 것입니다.`;
    } else if (errMsg.includes("API key not valid") || errMsg.includes("API_KEY_INVALID")) {
      userMsg += `🚨 [잘못된 API 키]\n- 입력하신 API 키가 유효하지 않습니다.\n- 복사하는 과정에서 앞뒤 문자나 따옴표(" 또는 ')가 포함되지 않았는지 다시 확인해 주세요.\n- Google AI Studio에서 새로 발급받아 다시 입력해 보세요.`;
    } else if (errMsg.includes("Generative Language API has not been used") || errMsg.includes("disabled")) {
      userMsg += `🚨 [API 미활성화]\n- 해당 구글 클라우드(GCP) 프로젝트에서 Generative Language API가 켜져 있지 않습니다.\n- Google AI Studio(https://aistudio.google.com/)에서 'Create API Key'를 눌러 만든 새로운 무료 키를 연동하시는 것을 권장합니다.`;
    } else if (errMsg.includes("location is not supported") || errMsg.includes("Location is not supported")) {
      userMsg += `🚨 [지원하지 않는 지역 / 국가]\n- 현재 접속 중인 IP 대역(혹은 활성화된 VPN)이 구글 Gemini API 지원 국가가 아닙니다.\n- 사용 중인 VPN을 끄거나 한국 IP 상태로 다시 시도해 주세요.`;
    } else {
      userMsg += `🚨 [상세 에러 피드백]:\n"${errMsg}"\n\n위 에러 로그를 확인한 후 적절히 조치해 주시기 바랍니다.`;
    }
    
    alert(userMsg);
  }

  // Dynamically query available models and pick the best Gemini model supported by the user's API Key
  async function resolveBestModel() {
    if (!apiKey) return;
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
      const response = await fetch(url);
      if (!response.ok) return;
      const data = await response.json();
      if (data && data.models && data.models.length > 0) {
        // Filter models that support content generation
        const validModels = data.models.filter(m => 
          m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent")
        );
        
        if (validModels.length > 0) {
          // Sort models so newer models or flash models are preferred
          const flashModels = validModels.filter(m => m.name.toLowerCase().includes("flash"));
          if (flashModels.length > 0) {
            flashModels.sort((a, b) => b.name.localeCompare(a.name));
            activeModel = flashModels[0].name;
          } else {
            const geminiModels = validModels.filter(m => m.name.toLowerCase().includes("gemini"));
            if (geminiModels.length > 0) {
              geminiModels.sort((a, b) => b.name.localeCompare(a.name));
              activeModel = geminiModels[0].name;
            } else {
              activeModel = validModels[0].name;
            }
          }
          console.log("Dynamically resolved active model:", activeModel);
        }
      }
    } catch (e) {
      console.warn("Could not list models, continuing with default:", e);
    }
  }

  // Low level Gemini API calling utility
  async function callGeminiAPI(prompt, systemInstruction) {
    // If the active model has not been resolved yet, try to resolve it first
    if (activeModel === "models/gemini-1.5-flash") {
      await resolveBestModel();
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/${activeModel}:generateContent?key=${apiKey}`;
    
    const payload = {
      contents: [{ parts: [{ text: prompt }] }]
    };
    
    if (systemInstruction) {
      payload.systemInstruction = {
        parts: [{ text: systemInstruction }]
      };
    }
    
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.error?.message || `HTTP ${response.status}`);
    }
    
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text;
  }

  // --- INTERACTIVE PREVIEW MODE (Word click TTS + Dictionary) ---
  
  function renderInteractivePreview() {
    const text = editorEng.value.trim();
    if (!text) {
      previewEng.innerHTML = `
        <p style="color: var(--text-light); text-align: center; margin-top: 100px;">
          영어 대본이 비어 있습니다. 대본을 먼저 작성해 주세요.
        </p>`;
      return;
    }
    
    previewEng.innerHTML = "";
    
    // Split by paragraphs
    const paragraphs = text.split(/\n\s*\n/);
    
    paragraphs.forEach((pText) => {
      if (pText.trim() === "" || pText.trim() === "---") return;
      
      const pNode = document.createElement("p");
      
      // Tokenize paragraph by whitespace, but keep punctuation intact on the word
      const tokens = pText.split(/(\s+)/);
      
      tokens.forEach((token) => {
        if (token.trim() === "") {
          pNode.appendChild(document.createTextNode(token));
        } else {
          // Tokenize word and punctuation
          const match = token.match(/^([a-zA-Z0-9'-]+)(.*)$/);
          if (match) {
            const word = match[1];
            const punc = match[2];
            
            const wordSpan = document.createElement("span");
            wordSpan.className = "word-span";
            wordSpan.textContent = word;
            wordSpan.dataset.word = word.toLowerCase();
            wordSpan.dataset.sentence = getSentenceContext(pText, token);
            
            wordSpan.addEventListener("click", (e) => {
              e.stopPropagation();
              handleWordClick(wordSpan, word, wordSpan.dataset.sentence);
            });
            
            pNode.appendChild(wordSpan);
            if (punc) {
              pNode.appendChild(document.createTextNode(punc));
            }
          } else {
            pNode.appendChild(document.createTextNode(token));
          }
        }
      });
      
      previewEng.appendChild(pNode);
    });
  }

  function getSentenceContext(paragraphText, wordToken) {
    const sentences = paragraphText.split(/(?<=[.!?])\s+/);
    for (const sent of sentences) {
      if (sent.includes(wordToken)) {
        return sent.trim();
      }
    }
    return paragraphText;
  }

  function handleWordClick(element, word, sentenceContext) {
    closeTooltip();
    activeWordElement = element;
    element.classList.add("active");
    
    const rect = element.getBoundingClientRect();
    const parentRect = element.offsetParent.getBoundingClientRect();
    
    const topPos = rect.bottom - parentRect.top + element.offsetParent.scrollTop + 8;
    let leftPos = rect.left - parentRect.left + (rect.width / 2) - 160;
    
    if (leftPos < 10) leftPos = 10;
    if (leftPos + 320 > parentRect.width) leftPos = parentRect.width - 330;
    
    dictTooltip.style.top = `${topPos}px`;
    dictTooltip.style.left = `${leftPos}px`;
    
    tooltipWordTitle.textContent = word;
    tooltipPos.textContent = "...";
    tooltipDefinition.textContent = "사전 정의 로딩 중...";
    tooltipExample.textContent = "";
    
    dictTooltip.classList.add("active");
    
    speakWord(word);
    
    tooltipTtsBtn.onclick = (e) => {
      e.stopPropagation();
      speakWord(word);
    };
    
    if (apiKey) {
      fetchWordDefinition(word, sentenceContext);
    } else {
      tooltipPos.textContent = "로컬 사전";
      tooltipDefinition.innerHTML = `정확한 문맥 검색을 위해서는 상단 <strong>설정 아이콘</strong>을 클릭하여 Gemini API Key를 등록해 주세요.`;
      tooltipExample.textContent = "Google AI Studio에서 무료로 즉시 발급 가능합니다.";
    }
  }

  function speakWord(word) {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = 'en-US';
      utterance.rate = 0.85;
      
      const voices = window.speechSynthesis.getVoices();
      const engVoice = voices.find(voice => voice.lang.startsWith('en') && voice.name.includes('Google'));
      if (engVoice) {
        utterance.voice = engVoice;
      }
      
      window.speechSynthesis.speak(utterance);
    }
  }

  async function fetchWordDefinition(word, sentence) {
    const prompt = `Translate and define the word "${word}" based on its context in the sentence: "${sentence}".
Return raw JSON ONLY. Do not wrap in markdown or any other tags.
JSON format must be precisely:
{
  "pos": "품사 (e.g. noun, verb, adjective 등)",
  "def": "문맥에 맞는 정확한 한국어 뜻",
  "example": "이 단어를 활용한 새로운 학습용 영어 예문 한 줄"
}`;
    
    try {
      const responseText = await callGeminiAPI(prompt);
      const cleanedText = responseText.replace(/```json|```/g, "").trim();
      const result = JSON.parse(cleanedText);
      
      tooltipPos.textContent = result.pos || "단어";
      tooltipDefinition.textContent = result.def || "뜻을 찾을 수 없습니다.";
      tooltipExample.textContent = result.example ? `"${result.example}"` : "";
    } catch (err) {
      console.error(err);
      tooltipPos.textContent = "오류";
      tooltipDefinition.textContent = "뜻을 불러오지 못했습니다.";
      tooltipExample.textContent = "네트워크 혹은 API 키 설정을 확인해 주십시오.";
    }
  }

  function closeTooltip() {
    dictTooltip.classList.remove("active");
    if (activeWordElement) {
      activeWordElement.classList.remove("active");
      activeWordElement = null;
    }
  }

  // --- REHEARSAL PRACTICE MODE (WITH INTEGRATED RECORDING) ---

  function openPracticeMode(engText) {
    resetRehearsalState();
    
    // Parse slides: split by custom divider '---' or double carriage returns, split to sentences/paragraphs
    slides = engText.split(/(?:\n\s*---\s*\n)|(?:\n\s*\n)/).map(s => s.trim()).filter(s => s !== "");
    
    if (slides.length === 0) {
      alert("대본을 파싱하지 못했습니다. 대본에 유효한 글자가 있는지 확인해 주세요.");
      return;
    }
    
    currentSlideIndex = 0;
    practiceOverlay.classList.add("active");
    
    // Show Cuecard View, hide Review View initially
    viewCuecard.style.display = "flex";
    viewCuecard.classList.add("active");
    viewReview.style.display = "none";
    viewReview.classList.remove("active");
    
    document.getElementById("practice-sidebar-controls").classList.remove("hidden");
    document.getElementById("practice-progress-container-wrapper").classList.remove("hidden");
    
    updateSlideDisplay();
    
    // Calculate expected maximum duration for the progress bar
    const words = engText.split(/\s+/).length;
    targetTimeSeconds = Math.max(30, Math.round((words / wpm) * 60));
  }

  function closePracticeMode() {
    stopRehearsalTimer();
    stopAudioRecording();
    
    if (activeReviewAudio) {
      activeReviewAudio.pause();
      activeReviewAudio = null;
    }
    
    if (recordingUrl) {
      URL.revokeObjectURL(recordingUrl);
      recordingUrl = null;
    }
    
    practiceOverlay.classList.remove("active");
  }

  function resetRehearsalState() {
    // Reset UI buttons
    recordingPulse.classList.add("hidden");
    
    // Reset timer state
    elapsedTime = 0;
    timerRunning = false;
    if (timerInterval) clearInterval(timerInterval);
    timerDisplay.textContent = "00:00";
    timerDisplay.style.color = "var(--text-main)";
    practiceProgressBar.style.width = "0%";
    
    transitions = [];
    audioChunks = [];
    if (recordingUrl) {
      URL.revokeObjectURL(recordingUrl);
      recordingUrl = null;
    }
  }

  // Integrated control: Start Practice & Recording
  async function startRehearsal() {
    if (timerRunning) return;
    
    audioChunks = [];
    
    try {
      // 1. Request Mic & Start Recording
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunks.push(e.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: "audio/webm" });
        recordingUrl = URL.createObjectURL(audioBlob);
        
        // Stop all tracks on the stream to release the mic icon in browser
        stream.getTracks().forEach(track => track.stop());
        
        // Automatically switch overlay content to Review Feedback Screen
        showFeedbackReview();
      };
      
      mediaRecorder.start();
      
      // 2. Start Timer
      timerRunning = true;
      recordingPulse.classList.remove("hidden");
      updateSlideDisplay();
      
      timerInterval = setInterval(() => {
        elapsedTime++;
        timerDisplay.textContent = formatTime(elapsedTime);
        
        // Progress bar updates relative to WPM estimate
        const pct = Math.min((elapsedTime / targetTimeSeconds) * 100, 100);
        practiceProgressBar.style.width = `${pct}%`;
        
        // Time over warnings
        if (elapsedTime > targetTimeSeconds) {
          timerDisplay.style.color = "var(--danger)";
        }
      }, 1000);
      
      // 3. Initialize transitions
      transitions = [{ slideIndex: 0, start: 0, end: null }];
      currentSlideIndex = 0;
      updateSlideDisplay();
      
    } catch (err) {
      console.error(err);
      alert("연습을 시작하기 위해 마이크 권한 승인이 필요합니다.\n오류 정보: " + err.message);
    }
  }

  // Integrated control: Stop Rehearsal & Recording
  function completeRehearsal() {
    if (!timerRunning) return;
    
    // Stop Rehearsal Timer
    stopRehearsalTimer();
    
    // Log the end timestamp of the final slide
    if (transitions.length > 0) {
      transitions[transitions.length - 1].end = elapsedTime;
    }
    
    // Stop Audio Recording
    stopAudioRecording();
  }

  function stopRehearsalTimer() {
    timerRunning = false;
    if (timerInterval) {
      clearInterval(timerInterval);
    }
  }

  function stopAudioRecording() {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      recordingPulse.classList.add("hidden");
    }
  }

  // Navigate slides and record timestamp segment
  function navigateSlide(direction) {
    // Only track transitions if rehearsal is actually running
    if (timerRunning) {
      // Record end of current slide
      if (transitions.length > 0) {
        transitions[transitions.length - 1].end = elapsedTime;
      }
      
      const nextIdx = currentSlideIndex + direction;
      if (nextIdx >= 0 && nextIdx < slides.length) {
        currentSlideIndex = nextIdx;
        updateSlideDisplay();
        
        // Record start of the new slide
        transitions.push({ slideIndex: currentSlideIndex, start: elapsedTime, end: null });
      }
    } else {
      // Rehearsal is not running (free nav)
      const nextIdx = currentSlideIndex + direction;
      if (nextIdx >= 0 && nextIdx < slides.length) {
        currentSlideIndex = nextIdx;
        updateSlideDisplay();
      }
    }
  }

  function updateSlideDisplay() {
    cueCardContent.innerHTML = "";
    const text = slides[currentSlideIndex] || "대본 내용이 없습니다.";
    cueCardContent.textContent = text;
    
    currentSlideNum.textContent = slides.length > 0 ? currentSlideIndex + 1 : 0;
    totalSlideNum.textContent = slides.length;
    
    if (!timerRunning) {
      // Rehearsal has NOT started yet
      btnPracticeStart.classList.remove("hidden");
      btnPrevSlide.classList.add("hidden");
      
      btnNextSlide.classList.remove("hidden");
      btnNextSlide.disabled = true; // disabled until started
      btnPracticeComplete.classList.add("hidden");
    } else {
      // Rehearsal IS running
      btnPracticeStart.classList.add("hidden");
      
      // If it's the first slide, hide 'Previous Slide' button completely
      if (currentSlideIndex === 0) {
        btnPrevSlide.classList.add("hidden");
      } else {
        btnPrevSlide.classList.remove("hidden");
        btnPrevSlide.disabled = false;
      }
      
      // If it's the last slide, swap 'Next Slide' to 'Practice Complete'
      if (currentSlideIndex === slides.length - 1) {
        btnNextSlide.classList.add("hidden");
        btnPracticeComplete.classList.remove("hidden");
      } else {
        btnNextSlide.classList.remove("hidden");
        btnNextSlide.disabled = false;
        btnPracticeComplete.classList.add("hidden");
      }
    }
  }

  // --- REVIEW FEEDBACK SCREEN ---

  function showFeedbackReview() {
    // Hide Rehearsal view and Controls sidebar
    viewCuecard.style.display = "none";
    viewCuecard.classList.remove("active");
    
    document.getElementById("practice-sidebar-controls").classList.add("hidden");
    document.getElementById("practice-progress-container-wrapper").classList.add("hidden");
    
    // Show Feedback Review View
    viewReview.style.display = "flex";
    viewReview.classList.add("active");
    
    // Set total rehearsal time
    reviewTotalTime.textContent = formatTime(elapsedTime);
    
    renderReviewSentences();
  }

  function renderReviewSentences() {
    reviewSentencesContainer.innerHTML = "";
    
    slides.forEach((sentenceText, idx) => {
      // Calculate total seconds spent on this slide index
      const slideSegs = transitions.filter(t => t.slideIndex === idx);
      const timeSpent = slideSegs.reduce((sum, s) => {
        const segmentEnd = s.end !== null ? s.end : elapsedTime;
        return sum + (segmentEnd - s.start);
      }, 0);
      
      const card = document.createElement("div");
      card.className = "review-sentence-card";
      
      // Card Header (index and time duration)
      const header = document.createElement("div");
      header.className = "review-card-header";
      
      const label = document.createElement("span");
      label.textContent = `Slide ${idx + 1}`;
      
      const durationBadge = document.createElement("span");
      durationBadge.className = "review-card-duration";
      durationBadge.textContent = `${timeSpent}초 동안 머묾`;
      
      header.appendChild(label);
      header.appendChild(durationBadge);
      card.appendChild(header);
      
      // Card Text (sentence)
      const text = document.createElement("p");
      text.className = "review-card-text";
      text.textContent = sentenceText;
      card.appendChild(text);
      
      // Action Buttons
      const actions = document.createElement("div");
      actions.className = "review-card-actions";
      
      // 1. Native Speaker TTS Button
      const nativeBtn = document.createElement("button");
      nativeBtn.className = "review-btn review-btn-native";
      nativeBtn.textContent = "🔊 원어민 발음";
      nativeBtn.addEventListener("click", () => {
        playReviewTts(nativeBtn, sentenceText);
      });
      actions.appendChild(nativeBtn);
      
      // 2. User Recorded Segment Button
      const userBtn = document.createElement("button");
      userBtn.className = "review-btn review-btn-user";
      userBtn.textContent = "🎙️ 내 발음 듣기";
      
      // Disable user playback if they never visited this slide or spent no time
      if (timeSpent === 0 || slideSegs.length === 0 || !recordingUrl) {
        userBtn.disabled = true;
        userBtn.title = "이 슬라이드 단계의 녹음이 진행되지 않았습니다.";
      } else {
        userBtn.addEventListener("click", () => {
          playReviewUserVoice(userBtn, idx);
        });
      }
      actions.appendChild(userBtn);
      
      card.appendChild(actions);
      reviewSentencesContainer.appendChild(card);
    });
  }

  // Play Native TTS sentence inside review
  function playReviewTts(button, text) {
    if (!('speechSynthesis' in window)) return;
    
    stopActiveReviewAudio();
    
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    
    const voices = window.speechSynthesis.getVoices();
    const engVoice = voices.find(voice => voice.lang.startsWith('en') && voice.name.includes('Google'));
    if (engVoice) {
      utterance.voice = engVoice;
    }
    
    button.classList.add("playing");
    button.textContent = "🔊 재생 중...";
    
    utterance.onend = () => {
      button.classList.remove("playing");
      button.textContent = "🔊 원어민 발음";
    };
    
    utterance.onerror = () => {
      button.classList.remove("playing");
      button.textContent = "🔊 원어민 발음";
    };
    
    window.speechSynthesis.speak(utterance);
    
    // Save reference for stopping
    activeReviewAudio = {
      pause: () => {
        window.speechSynthesis.cancel();
        button.classList.remove("playing");
        button.textContent = "🔊 원어민 발음";
      }
    };
  }

  // Play User Audio Slice corresponding to the transition timestamps
  function playReviewUserVoice(button, slideIndex) {
    if (!recordingUrl) return;
    
    stopActiveReviewAudio();
    
    // Find the slide transition segments. If multiple, play the longest segment.
    const slideSegs = transitions.filter(t => t.slideIndex === slideIndex && (t.end !== null ? t.end : elapsedTime) > t.start);
    if (slideSegs.length === 0) return;
    
    const mainSeg = slideSegs.reduce((max, s) => {
      const currentLen = (s.end !== null ? s.end : elapsedTime) - s.start;
      const maxLen = (max.end !== null ? max.end : elapsedTime) - max.start;
      return currentLen > maxLen ? s : max;
    }, slideSegs[0]);
    
    const startSec = mainSeg.start;
    const endSec = mainSeg.end !== null ? mainSeg.end : elapsedTime;
    
    // Setup audio playback
    const audio = new Audio(recordingUrl);
    audio.currentTime = startSec;
    
    button.classList.add("playing");
    button.textContent = "🎙️ 재생 중...";
    
    audio.play();
    activeReviewAudio = audio;
    
    // Monitor segment end
    const onTimeUpdate = () => {
      if (audio.currentTime >= endSec) {
        audio.pause();
        audio.removeEventListener('timeupdate', onTimeUpdate);
        button.classList.remove("playing");
        button.textContent = "🎙️ 내 발음 듣기";
        if (activeReviewAudio === audio) activeReviewAudio = null;
      }
    };
    
    audio.addEventListener('timeupdate', onTimeUpdate);
    
    audio.onended = () => {
      button.classList.remove("playing");
      button.textContent = "🎙️ 내 발음 듣기";
      audio.removeEventListener('timeupdate', onTimeUpdate);
      if (activeReviewAudio === audio) activeReviewAudio = null;
    };
  }

  // Stop any active playing audio in the feedback screen
  function stopActiveReviewAudio() {
    if (activeReviewAudio) {
      activeReviewAudio.pause();
      activeReviewAudio = null;
    }
  }

  // Helper: Format seconds to MM:SS
  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins < 10 ? '0' + mins : mins}:${secs < 10 ? '0' + secs : secs}`;
  }

  // Rehearsal keyboard shortcuts (Space advances slides, arrows change slides)
  function handleGlobalShortcuts(e) {
    if (!practiceOverlay.classList.contains("active")) return;
    
    // Keyboard shortcuts are disabled if reviewing feedback
    if (viewReview.classList.contains("active")) return;
    
    if (e.code === "Space" && e.target === document.body) {
      e.preventDefault();
      if (!timerRunning) {
        startRehearsal();
      } else {
        navigateSlide(1);
      }
    } else if (e.code === "ArrowRight" || e.code === "PageDown") {
      e.preventDefault();
      navigateSlide(1);
    } else if (e.code === "ArrowLeft" || e.code === "PageUp") {
      e.preventDefault();
      navigateSlide(-1);
    }
  }
});
