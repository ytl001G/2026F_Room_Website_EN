import type { Paragraph, ReportPage } from './content';

// 원문: docs/final_scenario.md(2026-11-10 대조) — 문단 경계를 그대로 유지한다. 영어판(docs/english-glossary.md): 본문은 영어 번역.
// 숨은 글자 단서(영어판): 낱글자가 아니라 낱말 조각으로 — 공개 기록 END·LESS·RE·SEAR·CH(yellow, 한국어판 끝·없·는·탐·구), 비공개 기록 OPTIMAL·SOLU·TION(green, 한국어판 최·적·해). 드래그(선택)했을 때만 드러난다.
// 공동 연구 기록의 j33-2·j41-2·j45-2·j-moved는 서버 read-highlight(author.mjs)가 가리키는 id다.

export const publicReportPages: ReportPage[] = [
  {
    "id": "day-12",
    "title": "Planet Day 12",
    "paragraphs": [
      {
        "id": "p12-1",
        "text": "I gave Xeon to a mouse that knew the maze quite well. After the dose, it couldn't remember the route it had learned and kept wandering the same passages. It never found the exit before the observation ended.",
        "runs": [
          {
            "text": "I gave Xeon to a mouse that knew the maze quite well. After the dose, it couldn't remember the route it had learned and kept wandering the same passages. It never found the exit before the observation "
          },
          {
            "text": "end",
            "bold": true,
            "clue": "yellow"
          },
          {
            "text": "ed."
          }
        ]
      }
    ]
  },
  {
    "id": "day-17",
    "title": "Planet Day 17",
    "paragraphs": [
      {
        "id": "p17-1",
        "text": "This time I ran the test with a less concentrated dose of Xeon. Against all expectations, the mouse learned the maze quickly. Days later it still found its way without getting lost.",
        "runs": [
          {
            "text": "This time I ran the test with a "
          },
          {
            "text": "less",
            "bold": true,
            "clue": "yellow"
          },
          {
            "text": " concentrated dose of Xeon. Against all expectations, the mouse learned the maze quickly. Days later it still found its way without getting lost."
          }
        ]
      },
      {
        "id": "p17-2",
        "text": "At the right concentration, Xeon seems to strengthen memory and learning. It might even work as a treatment for memory disorders like dementia. It doesn't look hard to synthesize on Earth, either. I passed the results on to Alex."
      }
    ]
  },
  {
    "id": "day-25",
    "title": "Planet Day 25",
    "paragraphs": [
      {
        "id": "p25-1",
        "text": "I repeated the memory-boost experiment on the same subject. Now I'm seeing not only faster learning but a clear rise in intelligence.",
        "runs": [
          {
            "text": "I "
          },
          {
            "text": "re",
            "bold": true,
            "clue": "yellow"
          },
          {
            "text": "peated the memory-boost experiment on the same subject. Now I'm seeing not only faster learning but a clear rise in intelligence."
          }
        ]
      },
      {
        "id": "p25-2",
        "text": "Interesting. I'll mark it for ongoing observation and test it regularly."
      }
    ]
  },
  {
    "id": "day-27",
    "title": "Planet Day 27",
    "paragraphs": [
      {
        "id": "p27-1",
        "text": "The mouse from the repeated memory-boost experiments is gone. I searched around the cage but couldn't find it.",
        "runs": [
          {
            "text": "The mouse from the repeated memory-boost experiments is gone. I "
          },
          {
            "text": "sear",
            "bold": true,
            "clue": "yellow"
          },
          {
            "text": "ched around the cage but couldn't find it."
          }
        ]
      },
      {
        "id": "p27-2",
        "text": "Hmm… I'd better keep this from the others."
      }
    ]
  },
  {
    "id": "day-30",
    "title": "Planet Day 30",
    "paragraphs": [
      {
        "id": "p30-1",
        "text": "Someone opened my research records. I thought it was an outside intrusion, but Lily checked and found no trace of outside access.",
        "runs": [
          {
            "text": "Someone opened my research records. I thought it was an outside intrusion, but Lily "
          },
          {
            "text": "ch",
            "bold": true,
            "clue": "yellow"
          },
          {
            "text": "ecked and found no trace of outside access."
          }
        ]
      },
      {
        "id": "p30-2",
        "text": "I should make my records private from now on. I hope I'm worrying over nothing."
      }
    ]
  }
];

export const privateReportPages: ReportPage[] = [
  {
    "id": "day-31",
    "title": "Planet Day 31",
    "paragraphs": [
      {
        "id": "r31-1",
        "text": "I raised the Xeon concentration past the optimal level, all the way to the maximum. The subject gradually lost movement and its response to outside stimuli, and soon stopped all activity. It looks as if the high concentration of Xeon destroyed its brain.",
        "runs": [
          {
            "text": "I raised the Xeon concentration past the "
          },
          {
            "text": "optimal",
            "bold": true,
            "clue": "green"
          },
          {
            "text": " level, all the way to the maximum. The subject gradually lost movement and its response to outside stimuli, and soon stopped all activity. It looks as if the high concentration of Xeon destroyed its brain."
          }
        ]
      }
    ]
  },
  {
    "id": "day-42",
    "title": "Planet Day 42",
    "paragraphs": [
      {
        "id": "r42-1",
        "text": "Xeon is far more dangerous than I thought. I haven't worked out the mechanism, but I observed it acting directly on the brain's neural activity itself. In a strong enough solution, it could stop a human brain too.",
        "runs": [
          {
            "text": "Xeon is far more dangerous than I thought. I haven't worked out the mechanism, but I observed it acting directly on the brain's neural activity itself. In a strong enough "
          },
          {
            "text": "solu",
            "bold": true,
            "clue": "green"
          },
          {
            "text": "tion, it could stop a human brain too."
          }
        ]
      }
    ]
  },
  {
    "id": "day-48",
    "title": "Planet Day 48",
    "paragraphs": [
      {
        "id": "r48-1",
        "text": "Why write your results up so timidly? You could just do it yourself.",
        "variant": "intrusion",
        "runs": [
          {
            "text": "Why write your results up so timidly? You could just do it yourself."
          }
        ]
      },
      {
        "id": "r48-2",
        "text": "I kept raising the Xeon concentration bit by bit, and sure enough, the responses got slower and slower until the brain stopped.",
        "variant": "intrusion",
        "runs": [
          {
            "text": "I kept raising the Xeon concentra"
          },
          {
            "text": "tion",
            "bold": true,
            "clue": "green"
          },
          {
            "text": " bit by bit, and sure enough, the responses got slower and slower until the brain stopped."
          }
        ]
      },
      {
        "id": "r48-3",
        "text": "You really are a brilliant researcher. I'll put the results to good use.",
        "variant": "intrusion"
      }
    ]
  }
];

// 노아 하손 비공개 기록(음성 문서): final_scenario의 9문단 = nh-1…nh-9(lines.md 5-01…5-19를 문단으로 묶은 것). nh-8만 굵게.
export const noahHiddenParagraphs: Paragraph[] = [
  {
    "id": "nh-1",
    "text": "So someone actually managed to find this… Congratulations. I'm bored. Stay a while and hear a little story.",
    "variant": "noah",
    "runs": [
      {
        "text": "So someone actually managed to find this… Congratulations. I'm bored. Stay a while and hear a little story."
      }
    ]
  },
  {
    "id": "nh-2",
    "text": "Since I came here, I've had nothing to do. Truly nothing. So I picked up a hobby: observing other people. At some point, I started to see what the other crew members were thinking. It sounds like nonsense, but I really could.",
    "variant": "noah",
    "runs": [
      {
        "text": "Since I came here, I've had nothing to do. Truly nothing. So I picked up a hobby: observing other people. At some point, I started to see what the other crew members were thinking. It sounds like nonsense, but I really could."
      }
    ]
  },
  {
    "id": "nh-3",
    "text": "Alex and Eva were hiding something. I searched their rooms while they were away and learned a great deal.",
    "variant": "noah",
    "runs": [
      {
        "text": "Alex and Eva were hiding something. I searched their rooms while they were away and learned a great deal."
      }
    ]
  },
  {
    "id": "nh-4",
    "text": "For instance, that the government abandoned us. No more fuel. No more supplies. Once they learned Xeon can be synthesized on Earth, they had no reason to come for us.",
    "variant": "noah",
    "runs": [
      {
        "text": "For instance, that the government abandoned us. No more fuel. No more supplies. Once they learned Xeon can be synthesized on Earth, they had no reason to come for us."
      }
    ]
  },
  {
    "id": "nh-5",
    "text": "On top of that, Eva was secretly planning to go back to Earth. She called it Project ESCAPE. Did you know?",
    "variant": "noah",
    "runs": [
      {
        "text": "On top of that, Eva was secretly planning to go back to Earth. She called it Project ESCAPE. Did you know?"
      }
    ]
  },
  {
    "id": "nh-6",
    "text": "Do you know why she was preparing it in secret, without telling us? That woman meant to abandon us and go back alone.",
    "variant": "noah",
    "runs": [
      {
        "text": "Do you know why she was preparing it in secret, without telling us? That woman meant to abandon us and go back alone."
      }
    ]
  },
  {
    "id": "nh-7",
    "text": "Hah, and I do hate being betrayed…",
    "variant": "noah",
    "runs": [
      {
        "text": "Hah, and I do hate being betrayed…"
      }
    ]
  },
  {
    "id": "nh-8",
    "text": "I'll have to make the first move.",
    "variant": "noah",
    "runs": [
      {
        "text": "I'll have to make the first move.",
        "bold": true
      }
    ]
  },
  {
    "id": "nh-9",
    "text": "Ah, it won't do you any good, but since you made it this far, I'll release the lock.",
    "variant": "noah",
    "runs": [
      {
        "text": "Ah, it won't do you any good, but since you made it this far, I'll release the lock."
      }
    ]
  }
];

// 문단과 낭독 ID는 유지하면서 두 펼침에 나누어 싣는다.
export const noahHiddenPages: ReportPage[] = [
  { id: 'noah-1', title: '', paragraphs: noahHiddenParagraphs.slice(0, 3) },
  { id: 'noah-2', title: '', paragraphs: noahHiddenParagraphs.slice(3, 7) },
  { id: 'noah-3', title: '', paragraphs: noahHiddenParagraphs.slice(7, 8) },
  { id: 'noah-4', title: '', paragraphs: noahHiddenParagraphs.slice(8) },
];

export const jointReportPages: ReportPage[] = [
  {
    "id": "day-33",
    "title": "Planet Day 33 — Abnormal Response",
    "paragraphs": [
      {
        "id": "j33-1",
        "text": "I repeated the maze experiment with the same mouse, but the results change from day to day. Some days it remembers the route perfectly, and other days it wanders as if it had never seen the maze."
      },
      {
        "id": "j33-2",
        "text": "When I checked with the brainwave generator, two different selves were merged into a single body. A mouse with multiple personalities. How fascinating.",
        "runs": [
          {
            "text": "When I checked with the brainwave generator, "
          },
          {
            "text": "two different selves were merged into a single body. A mouse with multiple personalities. How fascinating.",
            "bold": true
          }
        ]
      }
    ]
  },
  {
    "id": "day-41",
    "title": "Planet Day 41 — Response by Personality",
    "paragraphs": [
      {
        "id": "j41-1",
        "text": "I gave the multiple-personality mouse from the last experiment enough Xeon to damage its memory, then put it in the maze. Only the personality present at the moment of the dose forgot the maze. The other one found its way as before."
      },
      {
        "id": "j41-2",
        "text": "Xeon acts only on the personality that perceives itself as having received the dose.",
        "runs": [
          {
            "text": "Xeon acts only on the personality that perceives itself as having received the dose.",
            "bold": true
          }
        ]
      }
    ]
  },
  {
    "id": "day-45",
    "title": "Planet Day 45 — Possibility of Recovery",
    "paragraphs": [
      {
        "id": "j45-1",
        "text": "I re-examined past subjects whose brain activity had stopped. Their responses had ceased completely, but the neural structures that held their memories were still intact."
      },
      {
        "id": "j45-2",
        "text": "If we could wake the remaining structures again, couldn't we bring back the stopped responses too?",
        "runs": [
          {
            "text": "If we could wake the remaining structures again, couldn't we bring back the stopped responses too?",
            "bold": true
          }
        ]
      }
    ]
  },
  {
    "id": "moved",
    "title": "[Recovery Experiment on Xeon-Induced Brain-Dead Neural Networks]",
    "paragraphs": [
      {
        "id": "j-moved",
        "text": "Moved",
        "variant": "moved"
      }
    ]
  }
];
