/* ------------------------------------------------------------------
   THE QUIZ  -  5 rounds x 5 questions. Edit freely.

   Question types
     mc   : multiple choice. Give  options: [...]  and  correct: <index of right option, starting at 0>
     type : typed answer.    Give  answer: 'Display answer'  and  accept: [alternative answers]
            Typos, missing/extra words, capital letters and punctuation are forgiven automatically.
            Add  reject: ['wrong answer that sounds close']  to stop a specific near-miss being accepted.

   Every question also has  fact: '...'  which is shown after the answer is revealed.

   Scoring (see settings): answer instantly = maxPoints, answer on the buzzer = maxPoints x minFraction.
   Wrong or no answer = 0. A round can have  multiplier: 2  for double points.
   The 2026 questions were checked against news sources on 27 November 2026.
   The last question (Coldplay kiss cam) is a clearly labelled 2025 throwback - delete it or swap it if you prefer.
------------------------------------------------------------------- */
window.BFQ_QUIZ = {
  title: 'The Big Fat Quiz of the Year',
  year: 2026,
  settings: {
    maxPoints: 1000,     // points for an instant correct answer
    minFraction: 0.5,    // a correct answer at the buzzer is worth maxPoints x this
    mcSeconds: 20,       // time allowed for multiple choice
    typeSeconds: 30      // time allowed for typed answers
  },

  rounds: [
    /* ---------------------------------------------------------- ROUND 1 */
    {
      id: 'pop', name: 'Pop Culture', emoji: '🎬',
      tagline: 'Red carpets, box offices and one very big wedding.',
      deco: ['🎬', '⭐', '🍿', '📸', '👗', '🎥'],
      theme: { bg1: '#3a0630', bg2: '#b3125f', ac: '#ff4fa3', ac2: '#ffe14d' },
      multiplier: 1,
      questions: [
        {
          type: 'mc',
          q: 'Which film won Best Picture at the 2026 Oscars?',
          options: ['Sinners', 'Hamnet', 'One Battle After Another', 'Marty Supreme'],
          correct: 2,
          fact: 'It won six Oscars in all, including Best Director for Paul Thomas Anderson. Sinners took four, including Best Actor for Michael B. Jordan.'
        },
        {
          type: 'type',
          q: 'Who hosted the 2026 Oscars?',
          answer: "Conan O'Brien",
          accept: ['Conan O Brien', 'Conan OBrien', 'Conan'],
          fact: "That's two years in a row in the hosting chair for Conan."
        },
        {
          type: 'mc',
          q: "Something very unexpected happened on stage during Bad Bunny's Super Bowl halftime show. What was it?",
          options: ['A surprise Taylor Swift duet', 'Two fans got married on stage', 'The Seahawks mascot crashed the set', 'The power cut out mid-song'],
          correct: 1,
          fact: 'A real wedding! The couple had invited Bad Bunny to their ceremony, so he suggested they marry during his set. He signed the marriage certificate as their witness.'
        },
        {
          type: 'type',
          q: "Which fashion house designed Taylor Swift's wedding dress?",
          answer: 'Dior',
          accept: ['Christian Dior', 'House of Dior', 'Dior Couture'],
          fact: 'Taylor and Travis Kelce tied the knot in July, with Taylor wearing Christian Dior.'
        },
        {
          type: 'mc',
          q: 'Spider-Man: Brand New Day smashed the record for biggest opening weekend ever. Whose record did it beat?',
          options: ['Star Wars: The Force Awakens', 'Barbie', 'Avatar: The Way of Water', 'Avengers: Endgame'],
          correct: 3,
          fact: '$360m in the US and Canada, versus Endgame’s $357m. Together with Christopher Nolan’s The Odyssey it also made the biggest cinema weekend in history.'
        }
      ]
    },

    /* ---------------------------------------------------------- ROUND 2 */
    {
      id: 'sport', name: 'Sport', emoji: '⚽',
      tagline: 'Goals, golds and a very long wait.',
      deco: ['⚽', '🏆', '🥇', '🎾', '🏈', '⛷️'],
      theme: { bg1: '#04301f', bg2: '#0b8a4a', ac: '#3dff8f', ac2: '#f5ff5c' },
      multiplier: 1,
      questions: [
        {
          type: 'mc',
          q: 'England beat France in the World Cup third-place play-off. What was the score?',
          options: ['2–1', '6–4', '3–2', '4–3'],
          correct: 1,
          fact: "A ten-goal thriller, with a hat-trick from Arsenal's Bukayo Saka."
        },
        {
          type: 'type',
          q: 'Who scored the only goal in the World Cup final as Spain beat Argentina?',
          answer: 'Ferran Torres',
          accept: ['Torres', 'Ferran'],
          reject: ['Fernando Torres'],
          fact: "He scored in the 106th minute of extra time at MetLife Stadium, giving Spain their second World Cup."
        },
        {
          type: 'mc',
          q: 'Arsenal were crowned Premier League champions in 2026. How long had they waited for the title?',
          options: ['22 years', '12 years', '17 years', '27 years'],
          correct: 0,
          fact: 'Their first title since the unbeaten Invincibles of 2003/04. They then lost the Champions League final to PSG on penalties in Budapest.'
        },
        {
          type: 'type',
          q: 'In which sport did Britain’s Matt Weston win two gold medals at the Winter Olympics?',
          answer: 'Skeleton',
          accept: ['Skeleton bobsleigh', 'Skeleton bobsled', 'Skeleton racing'],
          fact: 'Part of Team GB’s best-ever Winter Games in Milano Cortina: three golds and five medals in total.'
        },
        {
          type: 'mc',
          q: 'Who won the Wimbledon women’s singles title in 2026?',
          options: ['Coco Gauff', 'Mirra Andreeva', 'Elena Rybakina', 'Linda Noskova'],
          correct: 3,
          fact: 'Czech 21-year-old Noskova beat fellow Czech Karolina Muchova for her first Grand Slam. Jannik Sinner defended the men’s title.'
        }
      ]
    },

    /* ---------------------------------------------------------- ROUND 3 */
    {
      id: 'space', name: 'Space & Tech', emoji: '🚀',
      tagline: 'Eclipses, Moon missions and a very expensive phone.',
      deco: ['🚀', '🌑', '📱', '🛰️', '👨‍🚀', '☄️'],
      theme: { bg1: '#04123f', bg2: '#1747c9', ac: '#35d0ff', ac2: '#b388ff' },
      multiplier: 1,
      questions: [
        {
          type: 'mc',
          q: 'In August, Europe saw its first total solar eclipse in 27 years. Which country, along with Iceland, saw totality?',
          options: ['Italy', 'Greece', 'Spain', 'France'],
          correct: 2,
          fact: 'Spain and Iceland had the best seats on 12 August. The rest of Europe, including the UK, only got a partial show.'
        },
        {
          type: 'type',
          q: 'What was the Orion spacecraft that carried the Artemis II astronauts around the Moon called?',
          answer: 'Integrity',
          accept: [],
          fact: "Artemis II launched on 1 April – NASA’s first crewed Moon mission since 1972. The crew included the first woman, first Black astronaut and first non-American to travel around the Moon."
        },
        {
          type: 'mc',
          q: 'Which bit of kit on Artemis II unexpectedly became the mission’s biggest talking point?',
          options: ['The coffee machine', 'The space toilet', 'The onboard karaoke system', 'The zero-gravity trampoline'],
          correct: 1,
          fact: 'NASA officials ended up giving repeated updates on it – including one the day after the Moon flyby.'
        },
        {
          type: 'type',
          q: 'Apple unveiled its first ever foldable iPhone in September. What is it called?',
          answer: 'iPhone Duo',
          accept: ['Duo', 'Apple Duo', 'i phone duo'],
          fact: 'It costs $1,999 – the most expensive iPhone ever – and is shaped like a passport when closed.'
        },
        {
          type: 'mc',
          q: 'Who took over from Tim Cook as Apple CEO in September?',
          options: ['Craig Federighi', 'Greg Joswiak', 'John Ternus', 'Jeff Williams'],
          correct: 2,
          fact: 'John Ternus formally took over on 1 September – and the iPhone Duo was his first big launch.'
        }
      ]
    },

    /* ---------------------------------------------------------- ROUND 4 */
    {
      id: 'music', name: 'Music & Telly', emoji: '🎤',
      tagline: 'Eurovision, the Brits and an awful lot of ballroom.',
      deco: ['🎤', '🎶', '📺', '💃', '🎸', '🪩'],
      theme: { bg1: '#26064f', bg2: '#7a2ee6', ac: '#c77dff', ac2: '#ffd166' },
      multiplier: 1,
      questions: [
        {
          type: 'type',
          q: 'Bulgaria won Eurovision 2026 – their first ever victory. What was the winning song called?',
          answer: 'Bangaranga',
          accept: ['Bangarang', 'Bangaranga Dara', 'Dara Bangaranga'],
          fact: 'Dara scored 516 points in Vienna. Israel finished second and Romania third.'
        },
        {
          type: 'mc',
          q: 'Who won both Artist of the Year and Album of the Year at the 2026 Brit Awards?',
          options: ['Olivia Dean', 'Lola Young', 'Sam Fender', 'Dave'],
          correct: 0,
          fact: 'Olivia Dean won four Brits, including Song of the Year with Sam Fender for ‘Rein Me In’. Her album is The Art of Loving.'
        },
        {
          type: 'mc',
          q: 'The Brit Awards left London for the first time in 2026. Which city hosted?',
          options: ['Birmingham', 'Manchester', 'Glasgow', 'Liverpool'],
          correct: 1,
          fact: 'It was at the Co-op Live arena, with Jack Whitehall hosting.'
        },
        {
          type: 'mc',
          q: 'Who were crowned the winners of Love Island UK in July?',
          options: ['Jasmine & Kavan', 'Julia & Lorenzo', 'Angelista & Simba', 'Yasmin & Tommy'],
          correct: 1,
          fact: 'A shock twist left just three couples in the final. The winners shared £50,000.'
        },
        {
          type: 'type',
          q: 'Emma Willis, Josh Widdicombe and which professional dancer are Strictly’s brand-new hosts?',
          answer: 'Johannes Radebe',
          accept: ['Johannes', 'Radebe', 'Jo Radebe'],
          fact: 'The trio took over from Tess Daly and Claudia Winkleman.'
        }
      ]
    },

    /* ---------------------------------------------------------- ROUND 5 */
    {
      id: 'wild', name: 'Wildcard', emoji: '🤪',
      tagline: 'The weird, the wonderful and the weirdly specific.',
      deco: ['🤪', '🐒', '🚣', '📖', '🎲', '🔥'],
      theme: { bg1: '#3b1200', bg2: '#d9480f', ac: '#ffb703', ac2: '#ff5d8f' },
      multiplier: 1,
      questions: [
        {
          type: 'type',
          q: 'Collins Dictionary’s 2026 Word of the Year is slang for outshining someone. What is the word?',
          answer: 'Mogging',
          accept: ['Mog', 'Mogged', 'Mogg'],
          fact: 'It comes from ‘mog’, short for AMOG – ‘alpha male of the group’. It beat ‘friendslop’, ‘ghost job’ and ‘hydration break’ on the shortlist.'
        },
        {
          type: 'mc',
          q: 'Norway’s fans went viral at the World Cup with their ‘Viking Row’. Which sport were they imitating?',
          options: ['Rowing', 'Curling', 'Archery', 'Fishing'],
          correct: 0,
          fact: 'It was Norway’s first men’s World Cup in 28 years. Fans sat in formation, rocked back and forth and shouted ‘ROW!’.'
        },
        {
          type: 'type',
          q: 'Punch, a baby macaque, became an internet sensation cuddling a plush toy from IKEA. Which animal is the toy?',
          answer: 'Orangutan',
          accept: ['Orang-utan', 'Orang utan', 'Orangutang', 'Djungelskog'],
          fact: 'The toy is IKEA’s Djungelskog. Punch lives at Ichikawa City Zoo near Tokyo, and IKEA Japan donated dozens of plushies to the zoo.'
        },
        {
          type: 'mc',
          q: 'Which tennis legend came out of retirement, aged 44, to play singles at Wimbledon?',
          options: ['Venus Williams', 'Maria Sharapova', 'Kim Clijsters', 'Serena Williams'],
          correct: 3,
          fact: 'Serena lost in round one in three sets to 20-year-old Maya Joint, in her first singles match in nearly four years.'
        },
        {
          type: 'type',
          q: 'THROWBACK (it was last year, but nobody forgot!): a Coldplay concert kiss cam outed the CEO of which tech company?',
          answer: 'Astronomer',
          accept: ['Astronomer.io', 'Astronomer io', 'Astronomer Inc'],
          fact: 'Chris Martin joked that the pair were either having an affair or just very shy. It went viral within hours.'
        }
      ]
    }
  ]
};
