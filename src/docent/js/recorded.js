// Made by qa/make_recording.mjs from qa/recorded-run.json (one real run). Do not edit by hand.
export default {
 "date": "2026-12-22",
 "model": "gemini-3.5-flash-lite",
 "requests": 19,
 "seconds": 46,
 "steps": [
  {
   "t": 0,
   "who": "You",
   "text": "Plan a small exhibition on night in art for a class of 12-year-olds, 45 minutes"
  },
  {
   "t": 1.6,
   "who": "Docent",
   "text": "Hands the job to the planner: “Audience: 12-year-olds, Minutes: 45, Theme: Night in art, Works: 6”"
  },
  {
   "t": 3,
   "who": "Chicago",
   "text": "Asks for approval before it is contacted: “List 3 night artworks with id, title, artist, date, license.”",
   "node": "aic",
   "state": "asking"
  },
  {
   "t": 3,
   "who": "You",
   "text": "Allowed Chicago.",
   "node": "aic",
   "state": "searching"
  },
  {
   "t": 3.2,
   "who": "Cleveland",
   "text": "Asks for approval before it is contacted: “List 3 night artworks with id, title, artist, date, license.”",
   "node": "cma",
   "state": "asking"
  },
  {
   "t": 3.3,
   "who": "You",
   "text": "Allowed Cleveland.",
   "node": "cma",
   "state": "searching"
  },
  {
   "t": 3.5,
   "who": "The Met",
   "text": "Asks for approval before it is contacted: “List 3 night artworks with id, title, artist, date, license.”",
   "node": "met",
   "state": "asking"
  },
  {
   "t": 3.5,
   "who": "You",
   "text": "Allowed The Met.",
   "node": "met",
   "state": "searching"
  },
  {
   "t": 7.9,
   "who": "Chicago",
   "text": "Searches its own collection for “night”.",
   "node": "aic"
  },
  {
   "t": 8.4,
   "who": "Cleveland",
   "text": "Searches its own collection for “night”.",
   "node": "cma"
  },
  {
   "t": 8.9,
   "who": "The Met",
   "text": "Searches its own collection for “night”.",
   "node": "met"
  },
  {
   "t": 12.9,
   "who": "Chicago",
   "text": "Replies: “Here are 3 night artworks from the collection”",
   "node": "aic",
   "state": "replied"
  },
  {
   "t": 15.6,
   "who": "Cleveland",
   "text": "Replies: “Here are 3 night artworks from the collection”",
   "node": "cma",
   "state": "replied"
  },
  {
   "t": 18.9,
   "who": "The Met",
   "text": "Got 1 match. Searches its own collection for “moon”.",
   "node": "met"
  },
  {
   "t": 20.7,
   "who": "The Met",
   "text": "Got 0 matches. Searches its own collection for “night” (prints only).",
   "node": "met"
  },
  {
   "t": 21.6,
   "who": "The Met",
   "text": "Got 0 matches. Searches its own collection for “night” (paintings only).",
   "node": "met"
  },
  {
   "t": 22.4,
   "who": "The Met",
   "text": "Got 0 matches. Searches its own collection for “dark”.",
   "node": "met"
  },
  {
   "t": 30.4,
   "who": "The Met",
   "text": "Replies: “Here is 1 artwork matching \"night\" and 2 additional artworks from the collection”",
   "node": "met",
   "state": "replied"
  },
  {
   "t": 31.5,
   "who": "Planner",
   "text": "Sends 6 picks, each with an id, a museum and a licence. The page checks every claim against the museum's record.",
   "act": "plan"
  },
  {
   "t": 33.1,
   "who": "Docent",
   "text": "Asks the writer for the handout: “Level: secondary, Audience: 12-year-olds”"
  },
  {
   "t": 36.4,
   "who": "Writer",
   "text": "Reads the finished wall."
  },
  {
   "t": 39.5,
   "who": "Writer",
   "text": "Sends 12 questions for 6 works.",
   "act": "handout"
  },
  {
   "t": 45.6,
   "who": "Docent",
   "text": "A 45-minute exhibition on \"Night in Art\" for 12-year-olds is now hanging on the wall, featuring 6 works with contributions from the Art Institute of Chicago, the Cleveland Museum of Art, and The Met. "
  }
 ],
 "plan": {
  "duration_min": 45,
  "theme": "Night in art",
  "title": "Night in Art",
  "audience": "12-year-olds",
  "picks": [
   {
    "museum": "aic",
    "id": "aic:81527",
    "license": "Public Domain",
    "note": "Mother's Goodnight Kiss by Mary Cassatt (1888)"
   },
   {
    "license": "Public Domain",
    "note": "Penitent Saint Peter by Jusepe de Ribera (c. 1630)",
    "museum": "aic",
    "id": "aic:120172"
   },
   {
    "id": "aic:154235",
    "note": "The Girl by the Window by Edvard Munch (1893)",
    "museum": "aic",
    "license": "Public Domain"
   },
   {
    "note": "The two couples reach a foreign city where they make their home, from a Tuti-nama (Tales of a Parrot): Thirty-third Night by Unknown (c. 1560)",
    "id": "cma:137621",
    "museum": "cma",
    "license": "CC0"
   },
   {
    "license": "CC0",
    "note": "The origin of music from a fabulous bird of India which had seven holes in its beak, from a Tuti-nama (Tales of a Parrot): Fourteenth Night by Unknown (c. 1560)",
    "id": "cma:137385",
    "museum": "cma"
   },
   {
    "license": "CC0",
    "museum": "met",
    "id": "met:10872",
    "note": "City and Sunset by Henry Farrer (Undated)"
   }
  ]
 },
 "handout": {
  "works": [
   {
    "questions": [
     "What expressions do you notice on the faces in the artwork?",
     "How does the lighting highlight the subjects in the scene?"
    ],
    "id": "aic:81527"
   },
   {
    "questions": [
     "What textures stand out in the clothing and background?",
     "Where is the light source coming from and what does it illuminate?"
    ],
    "id": "aic:120172"
   },
   {
    "questions": [
     "What mood does the dark window create compared to the lit interior?",
     "What details do you see looking out into the space?"
    ],
    "id": "aic:154235"
   },
   {
    "questions": [
     "What architectural details are visible in the background buildings?",
     "How are the figures arranged within the setting?"
    ],
    "id": "cma:137621"
   },
   {
    "id": "cma:137385",
    "questions": [
     "What patterns or natural elements can you spot around the bird?",
     "How are the human figures interacting with the creature?"
    ]
   },
   {
    "id": "met:10872",
    "questions": [
     "What shapes and lines define the buildings against the sky?",
     "How does the color choice convey the time of day?"
    ]
   }
  ],
  "intro": "Welcome to our exhibition featuring works from the Art Institute of Chicago, Cleveland Museum of Art, and The Metropolitan Museum of Art. Explore these diverse pieces and observe the distinct details in each creation.",
  "level": "secondary"
 }
};
