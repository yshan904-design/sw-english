// Academic Presentation Expression Library
const presentationPhrases = [
  {
    category: "Introduction (서론)",
    items: [
      { english: "Hello, everyone. Thank you for being here today.", korean: "안녕하세요, 여러분. 오늘 이 자리에 참석해주셔서 감사합니다." },
      { english: "Today, I would like to talk about...", korean: "오늘 저는 ...에 대해 말씀드리고자 합니다." },
      { english: "My name is [Name], and I am majoring in Philosophy.", korean: "제 이름은 [이름]이며, 철학을 전공하고 있습니다." },
      { english: "The purpose of my presentation today is to analyze...", korean: "오늘 제 발표의 목적은 ...을 분석하는 것입니다." },
      { english: "I have divided my presentation into three main parts.", korean: "저는 오늘 발표를 크게 세 부분으로 나누었습니다." },
      { english: "First, I will look at...; then, I will discuss...; and finally, I will focus on...", korean: "먼저 ...을 살펴보고, 그 다음 ...에 대해 논의한 뒤, 마지막으로 ...에 초점을 맞추겠습니다." }
    ]
  },
  {
    category: "Transitions & Details (본론 및 연결)",
    items: [
      { english: "Now, let's move on to the first main point, which is...", korean: "이제 첫 번째 주요 쟁점인 ...으로 넘어가 보겠습니다." },
      { english: "This brings me to the next point, namely...", korean: "이것은 저를 다음 쟁점, 즉 ...으로 이끕니다." },
      { english: "To illustrate this point, let's look at...", korean: "이 점을 설명하기 위해, ...을 살펴보도록 하겠습니다." },
      { english: "On one hand, it is argued that...; on the other hand, we must consider...", korean: "한편으로는 ...라는 주장이 있지만, 다른 한편으로는 ...을 고려해야 합니다." },
      { english: "Consequently, this leads to the conclusion that...", korean: "결과적으로, 이것은 ...라는 결론으로 이어집니다." },
      { english: "Furthermore, it is important to note that...", korean: "나아가, ...라는 점을 유의하는 것이 중요합니다." }
    ]
  },
  {
    category: "Describing Visuals (시각자료 설명)",
    items: [
      { english: "As you can see from this slide...", korean: "이 슬라이드에서 보실 수 있듯이..." },
      { english: "This graph shows the relationship between...", korean: "이 그래프는 ... 사이의 관계를 나타냅니다." },
      { english: "I'd like to draw your attention to this particular chart.", korean: "이 특정 차트에 여러분의 주목을 끌고 싶습니다." },
      { english: "The vertical axis represents... while the horizontal axis indicates...", korean: "세로축은 ...을 나타내고, 가로축은 ...을 표시합니다." },
      { english: "This diagram illustrates the process of...", korean: "이 다이어그램은 ...의 과정을 보여줍니다." }
    ]
  },
  {
    category: "Conclusion (결론)",
    items: [
      { english: "To summarize the main points...", korean: "주요 논점들을 요약해 보겠습니다." },
      { english: "In conclusion, I would like to emphasize that...", korean: "결론적으로, 저는 ...을 강조하고 싶습니다." },
      { english: "This research suggests that...", korean: "이 연구는 ...을 시사합니다." },
      { english: "Thank you for your time and attention.", korean: "시간을 내어 경청해주셔서 감사합니다." },
      { english: "That brings me to the end of my presentation. Thank you.", korean: "이것으로 제 발표를 마치겠습니다. 감사합니다." }
    ]
  },
  {
    category: "Handling Q&A (질의응답)",
    items: [
      { english: "I would be happy to open the floor for any questions.", korean: "이제 질문을 받도록 하겠습니다." },
      { english: "Thank you for your question. That is a very interesting point.", korean: "질문해주셔서 감사합니다. 매우 흥미로운 지점입니다." },
      { english: "Could you please clarify what you mean by...", korean: "말씀하신 ...의 의미를 조금 더 명확히 설명해 주시겠습니까?" },
      { english: "That's a complex issue. Let me explain it in more detail.", korean: "그것은 복잡한 문제입니다. 조금 더 자세히 설명해 드리겠습니다." },
      { english: "I'm afraid I don't have that data on hand, but I will check and follow up with you.", korean: "지금 바로 관련 자료를 가지고 있지는 않지만, 확인 후 알려드리겠습니다." },
      { english: "To answer your question briefly...", korean: "질문에 대해 간단히 답변해 드리자면..." }
    ]
  }
];

// Export if module environment, otherwise expose to window
if (typeof module !== 'undefined' && module.exports) {
  module.exports = presentationPhrases;
} else {
  window.presentationPhrases = presentationPhrases;
}
