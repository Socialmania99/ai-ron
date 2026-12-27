export const types = {
  image: ["Image", "image/png,image/jpeg,image/webp,image/avif,image/gif"],
  images: ["Images", "image/png,image/jpeg,image/webp,image/avif,image/gif"],
  pdf: ["PDF document", ".pdf"],
  docx: ["Word document", ".docx"],
  pptx: ["Presentation", ".pptx"],
  xlsx: ["Excel workbook", ".xlsx"],
  audio: ["Audio recording", "audio/*"],
  video: ["Video with audio", "video/*"],
  mic: ["Recording", "audio/*"],
  captions: ["Subtitle or transcript", ".vtt,.srt,.txt"],
};
const examples = {
  equation: "2x + 5 = 13",
  graph: "x^2 - 4",
  chem: "Fe + O2 -> Fe2O3",
  prompt: "Write a short invitation to our design workshop.",
  notes:
    "Gravity: A force of attraction between masses\nOrbit: A curved path around another body\nInertia: Resistance to a change in motion",
  outline:
    "A better morning\nWake up | Keep a regular schedule\nWalk | Spend ten minutes outdoors\nPlan | Pick three priorities",
  citation:
    "The city garden\nPatel, A.\n2025\nhttps://example.org/garden\nCity Journal",
  time: "1700000000",
  json: '[{"name":"Mira","score":92},{"name":"Jay","score":87}]',
  csv: "name,score\nMira,92\nJay,87",
  captions:
    "0:00 Welcome to the garden.\n0:05 Bees help the garden grow.\n0:12 Native plants give bees a place to rest.",
  resume:
    "Your name\nEmail  •  Location\n\nPROFILE\nShort introduction\n\nEXPERIENCE\nRole, organization, dates\nKey achievement\n\nEDUCATION\nDegree and college",
  text: "The Moon orbits Earth in about 27 days. Its gravity causes tides in our oceans. The Moon reflects sunlight. As it travels around Earth, the illuminated portion we see changes.",
};
const custom = {
  16: "Why does the sky look blue?",
  11: "How can I find the area of a triangle?",
  38: "How can I split 45 apples evenly among five groups?",
  39: "function multiply(a, b) { return a + b }",
  40: "Compare taking a train with driving to work.",
  42: "An invitation for a neighborhood art fair",
  43: "How can a school reduce food waste?",
  45: "Space\nPlanets\nMoons\nStars\nGalaxies",
  47: "Collect ideas -> Sketch -> Build -> Review",
  48: "Application\nInterface\nStorage\nNotifications",
  49: "A gardener finds a very small door.",
  50: "Slow blue night",
  51: "Waking up early in the city",
  53: "What is an orbit?",
  61: "A visual identity for a summer festival",
  66: "Lavender evening",
  68: "Write a JavaScript function to reverse a string.",
  69: "Ask the team to review the new design by Friday.",
  70: "Three ways to grow herbs on a balcony",
  71: "The value of planting trees along city streets",
  80: "brighten and increase contrast",
  96: "Orange sunset in the mountains",
  98: "Still in motion",
  100: "Cool violet waves",
  106: "https://example.org",
  107: "Hello world!",
  115: "How are you today?",
  118: "# Field notes\n\n**Today** we visited the park.\n\n- Trees\n- Flowers",
};
export const demo = (t) =>
  custom[t.id] || examples[t.fields.split(" ")[0]] || examples.text;
export const hint = (t) => {
  const id = t.id;
  if (t.fields.includes("captions"))
    return "Use displayed video captions or an SRT, VTT or TXT file. Untimed lines get four seconds each. Links alone cannot be read offline.";
  if (id === 51)
    return "A template-based verse builder. Separate two themes with a comma.";
  if (
    [4, 11, 16, 38, 39, 40, 41, 42, 43, 44, 49, 53, 68, 69, 70, 71].includes(id)
  )
    return "SmolLM2 135M runs here. Use a short English prompt and verify the draft before using it. Up to 2,600 characters.";
  if ([66, 96, 98, 100].includes(id))
    return "Procedural illustration. Color words guide the palette and your wording sets the pattern. This draws graphic compositions.";
  if ([81, 84, 89, 93].includes(id))
    return "Portrait uses a local model. Flat background samples the top-left pixel. Use ID sheets as layout drafts only.";
  if ([3, 17, 59].includes(id))
    return "These measurements cannot determine authorship or prove AI use.";
  if ([35, 37, 34, 32].includes(id))
    return "Text and values only. Complex formatting, formulas and scanned pages may need manual cleanup.";
  if (id === 80)
    return "Commands include brighten, dark, warm, contrast, grey, vivid, rotate, flip, blur and invert.";
  if ([14, 15, 60].includes(id))
    return (
      "First line sets the title. Add slide headings on new lines and separate details with |. Up to 32 slides." +
      (id === 15 ? "" : " A title alone uses local AI.")
    );
  if (id === 72)
    return "Enter title, author, year, URL and site on separate lines. Leave unknown fields blank.";
  if (id === 77) return "Acoustic measurements only. No voice imitation.";
  if (id === 10 || id === 74)
    return "Use arithmetic, square roots, linear or quadratic equations in x. For example, 2x + 5 = 13.";
  if (id === 58)
    return "Plot from −10 to 10. Try x^2, sqrt(x), sin(x) or cos(x). Zeros use sampled values.";
  if (id === 25)
    return "Paste a short passage. Two synthesized voices take turns reading the main ideas.";
  if ([5, 6, 7, 28, 31, 75].includes(id))
    return "English speech up to 30 minutes. Whisper Tiny runs locally. Clear WAV or WebM with Opus works best.";
  if (id === 12)
    return "Enter keywords or a question to retrieve relevant excerpts from a searchable PDF.";
  if (t.fields.includes("region"))
    return "Drag over the part of the photo you want to change. Edges are sampled for fill tools.";
  if (t.fields.includes("notes"))
    return "One term: definition per line, or paste notes to create fill-in-the-blank questions.";
  if ([45, 47, 48].includes(id))
    return "Enter one short label per line. Mind maps use up to 9 labels. Diagrams use up to 20.";
  return "";
};
