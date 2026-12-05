/* AI Study Guru — Academic Notebook-Style Diagram Engine & Multi-Subject Registry */
(function () {
  const SUBJECT_REGISTRY = [
    { id: "software-engineering", name: "Software Engineering", nameHi: "सॉफ़्टवेयर इंजीनियरिंग", icon: "📘", desc: "6 Units • 25 Official Topics • Bilingual Notes & Video Lectures", active: true, units: 6 },
    { id: "dccn", name: "DCCN (Data Communication & Computer Networks)", nameHi: "डेटा कम्युनिकेशन एवं कंप्यूटर नेटवर्क", icon: "🌐", desc: "5 Units • 25 Topics • Handwritten PDF Notes, Diagrams & Video Lectures", active: true, units: 5 },
    { id: "data-science", name: "Data Science", nameHi: "डेटा साइंस", icon: "📊", desc: "Data Analysis, Visualization & Statistical Modeling", active: false, templates: ["Data Pipeline", "EDA Workflow", "Hypothesis Testing"] },
    { id: "iot", name: "IoT (Internet of Things)", nameHi: "इंटरनेट ऑफ़ थिंग्स", icon: "📡", desc: "Sensors, Microcontrollers, MQTT & Cloud Gateways", active: false, templates: ["Sensor-Gateway-Cloud Architecture", "MQTT Pub-Sub", "IoT Protocol Stack"] },
    { id: "ai", name: "Artificial Intelligence", nameHi: "आर्टिफिशियल इंटेलिजेंस", icon: "🤖", desc: "Intelligent Agents, Search Algorithms & Knowledge Representation", active: false, templates: ["Intelligent Agent", "BFS/DFS Search Tree", "Knowledge Base"] },
    { id: "machine-learning", name: "Machine Learning", nameHi: "मशीन लर्निंग", icon: "🧠", desc: "Supervised, Unsupervised Learning & Neural Networks", active: false, templates: ["ML Training Pipeline", "Linear Regression", "Neural Network"] },
    { id: "python", name: "Python Programming", nameHi: "पायथन प्रोग्रामिंग", icon: "🐍", desc: "Core Python, Data Structures, OOP & File Handling", active: false, templates: ["Control Flow", "Function Call Stack", "OOP Class Hierarchy"] },
    { id: "dbms", name: "Database Management System", nameHi: "डेटाबेस मैनेजमेंट सिस्टम", icon: "🗄️", desc: "ER Modeling, Normalization, SQL & Transactions", active: false, templates: ["ER Diagram", "3-Schema Architecture", "B+ Tree / Normalization"] },
  ];

  // Verified textbook diagrams for Software Engineering (Units 1–6)
  const VERIFIED_DIAGRAMS = {
    "unit-1/u1-t1": {
      diagramType: "Pressman's Layered Technology Architecture",
      layout: "layers",
      sourceRef: "Roger S. Pressman — Software Engineering: A Practitioner's Approach",
      verified: true,
      overviewEn: "Software engineering is a layered technology built on a bedrock of Quality Focus, topped by Process, Methods, and Tools.",
      overviewHi: "सॉफ़्टवेयर इंजीनियरिंग एक स्तरीय (Layered) तकनीक है जिसकी नींव क्वालिटी फ़ोकस है और उसके ऊपर प्रोसेस, मेथड्स और टूल्स की परतें होती हैं।",
      components: [
        {
          id: "quality",
          name: "Quality Focus (Bedrock)",
          nameHi: "क्वालिटी फ़ोकस (आधार परत)",
          roleEn: "Foundation layer ensuring reliability, usability, and adherence to organizational standards.",
          roleHi: "यह सबसे निचली नींव है जो सॉफ़्टवेयर की गुणवत्ता, विश्वसनीयता और मानकों को सुनिश्चित करती है।",
          exampleEn: "ISO 9001 quality checks and zero-defect targets in banking software.",
          exampleHi: "बैंकिंग ऐप में डेटा सुरक्षा और शून्य-त्रुटि मानक।",
          connectsTo: ["Process Layer"],
        },
        {
          id: "process",
          name: "Process Layer",
          nameHi: "प्रोसेस लेयर",
          roleEn: "Glue that holds technology layers together and enables timely, rational software delivery.",
          roleHi: "यह परत सभी तकनीकी परतों को जोड़ती है और समय पर प्रोजेक्ट पूरा करने का ढांचा देती है।",
          exampleEn: "Following Agile Sprint cycles or Waterfall milestones.",
          exampleHi: "एजाइल स्प्रिंट या वॉटरफॉल चरणों का पालन करना।",
          connectsTo: ["Methods Layer"],
        },
        {
          id: "methods",
          name: "Methods Layer",
          nameHi: "मेथड्स लेयर",
          roleEn: "Provides technical 'how-to' tasks: requirement analysis, design modeling, coding, and testing.",
          roleHi: "यह तकनीकी तरीके बताती है कि रिक्वायरमेंट विश्लेषण, डिज़ाइन, कोडिंग और टेस्टिंग कैसे करें।",
          exampleEn: "Drawing DFD/UML diagrams and writing JUnit test cases.",
          exampleHi: "DFD/UML डायग्राम बनाना और यूनिट टेस्ट लिखना।",
          connectsTo: ["Tools Layer"],
        },
        {
          id: "tools",
          name: "Tools Layer (Top)",
          nameHi: "टूल्स लेयर (ऊपरी परत)",
          roleEn: "Automated/semi-automated CASE tools supporting Process and Methods.",
          roleHi: "यह स्वचालित टूल्स प्रदान करती है जो प्रोसेस और मेथड्स को तेज़ और आसान बनाते हैं।",
          exampleEn: "VS Code, Git, Jira, Selenium.",
          exampleHi: "VS Code, Git, Jira और Selenium का उपयोग।",
          connectsTo: [],
        },
      ],
    },
    "unit-1/u1-t2": {
      diagramType: "Software Development Framework (SDLC)",
      layout: "flow",
      sourceRef: "IEEE / Standard SDLC Convention",
      verified: true,
      overviewEn: "Standard Software Development Life Cycle showing sequential phases from Requirements to Maintenance.",
      overviewHi: "मानक सॉफ़्टवेयर डेवलपमेंट लाइफ साइकिल (SDLC) जो आवश्यकता से लेकर मेंटेनेंस तक के चरण दिखाता है।",
      components: [
        { id: "req", name: "Requirement Gathering", nameHi: "रिक्वायरमेंट एकत्र करना", roleEn: "Collects user and system requirements into SRS.", roleHi: "ग्राहक की ज़रूरतें समझकर SRS दस्तावेज़ बनाना।", exampleEn: "Interviewing hospital staff for aHMS.", exampleHi: "अस्पताल स्टाफ से ज़रूरतें पूछना।", connectsTo: ["System Design"] },
        { id: "des", name: "System Design", nameHi: "सिस्टम डिज़ाइन", roleEn: "Defines architecture, database, and UI blueprints.", roleHi: "सॉफ़्टवेयर का आर्किटेक्चर और डेटाबेस डिज़ाइन तैयार करना।", exampleEn: "ER diagram and API blueprint.", exampleHi: "ER डायग्राम और स्क्रीन लेआउट बनाना।", connectsTo: ["Implementation (Coding)"] },
        { id: "cod", name: "Implementation (Coding)", nameHi: "कोडिंग / निर्माण", roleEn: "Developers write source code based on design.", roleHi: "डिज़ाइन के अनुसार प्रोग्रामिंग भाषा में कोड लिखना।", exampleEn: "Writing backend in Python/Java.", exampleHi: "Python या Java में कोड लिखना।", connectsTo: ["Software Testing"] },
        { id: "tst", name: "Software Testing", nameHi: "सॉफ़्टवेयर टेस्टिंग", roleEn: "Verifies code against SRS and fixes defects.", roleHi: "सॉफ़्टवेयर की गलतियाँ (Bugs) ढूंढकर उन्हें ठीक करना।", exampleEn: "Unit, integration, and system testing.", exampleHi: "यूनिट और सिस्टम टेस्टिंग करना।", connectsTo: ["Deployment & Maintenance"] },
        { id: "dep", name: "Deployment & Maintenance", nameHi: "डिप्लॉयमेंट और मेंटेनेंस", roleEn: "Releases software to users and applies ongoing updates.", roleHi: "यूज़र्स को सॉफ़्टवेयर सौंपना और समय-समय पर अपडेट देना।", exampleEn: "Publishing app and releasing security patches.", exampleHi: "ऐप लॉन्च करना और बग फिक्स अपडेट देना।", connectsTo: [] },
      ],
    },
    "unit-1/u1-t3": {
      diagramType: "Generic Process Framework & Process Models",
      layout: "hub",
      sourceRef: "Roger S. Pressman — Chapter 2 (Process Models)",
      verified: true,
      overviewEn: "Shows the 5 Generic Process Framework activities and how Prescriptive & Specialized Process Models branch from them.",
      overviewHi: "यह डायग्राम 5 मुख्य प्रोसेस फ़्रेमवर्क गतिविधियों और उनसे जुड़े प्रिस्क्रिप्टिव व स्पेशलाइज़्ड मॉडल्स को दिखाता है।",
      components: [
        { id: "comm", name: "1. Communication", nameHi: "कम्युनिकेशन", roleEn: "Collaborating with stakeholders to gather requirements.", roleHi: "ग्राहक से बातचीत कर ज़रूरतें समझना।", exampleEn: "Client kickoff meeting.", exampleHi: "क्लाइंट के साथ पहली मीटिंग।", connectsTo: ["2. Planning"] },
        { id: "plan", name: "2. Planning", nameHi: "प्लानिंग", roleEn: "Creates project map: tasks, risks, resources, schedule.", roleHi: "कार्य, समय, बजट और जोखिम की योजना बनाना।", exampleEn: "Creating WBS and Gantt chart.", exampleHi: "प्रोजेक्ट शेड्यूल बनाना।", connectsTo: ["3. Modeling"] },
        { id: "mod", name: "3. Modeling", nameHi: "मॉडलिंग", roleEn: "Builds analysis and design models to understand structure.", roleHi: "सिस्टम को समझने के लिए विश्लेषण और डिज़ाइन मॉडल बनाना।", exampleEn: "UML Use Case and Class diagrams.", exampleHi: "DFD और UML डायग्राम बनाना।", connectsTo: ["4. Construction"] },
        { id: "con", name: "4. Construction", nameHi: "कंस्ट्रक्शन", roleEn: "Combines code generation and testing.", roleHi: "कोडिंग करना और साथ-साथ टेस्टिंग करना।", exampleEn: "Writing modules and running unit tests.", exampleHi: "मॉड्यूल कोड करके टेस्ट करना।", connectsTo: ["5. Deployment"] },
        { id: "dep", name: "5. Deployment", nameHi: "डिप्लॉयमेंट", roleEn: "Delivers software to customer and collects feedback.", roleHi: "ग्राहक को सॉफ़्टवेयर देना और फीडबैक लेना।", exampleEn: "Production rollout and user feedback.", exampleHi: "लाइव सर्वर पर डालना।", connectsTo: [] },
      ],
    },
    "unit-1/u1-t4": {
      diagramType: "Agile Scrum Iterative Cycle",
      layout: "flow",
      sourceRef: "Agile Manifesto & Scrum Guide",
      verified: true,
      overviewEn: "Iterative Agile Scrum workflow delivering working software in short Sprints (XP, ASD, Scrum, DSDM, Crystal).",
      overviewHi: "एजाइल स्क्रम चक्र जो छोटे स्प्रिंट्स में काम करने वाला सॉफ़्टवेयर डिलीवर करता है।",
      components: [
        { id: "pb", name: "Product Backlog", nameHi: "प्रोडक्ट बैकलॉग", roleEn: "Prioritized list of all desired features maintained by Product Owner.", roleHi: "सभी ज़रूरी फ़ीचर्स की प्राथमिकता वाली सूची।", exampleEn: "Login, Cart, Payment user stories.", exampleHi: "लॉगिन और पेमेंट की यूज़र स्टोरीज़।", connectsTo: ["Sprint Planning"] },
        { id: "sp", name: "Sprint Planning", nameHi: "स्प्रिंट प्लानिंग", roleEn: "Team selects top backlog items for a 2–4 week Sprint.", roleHi: "टीम अगले 2–4 हफ़्तों के स्प्रिंट का लक्ष्य तय करती है।", exampleEn: "Choosing 5 stories for Sprint 1.", exampleHi: "स्प्रिंट 1 के लिए 5 कार्य चुनना।", connectsTo: ["Daily Scrum & Execution"] },
        { id: "ds", name: "Daily Scrum & Execution", nameHi: "डेली स्क्रम (15 मिनट)", roleEn: "15-min daily standup to track progress and remove blockers.", roleHi: "रोज़ाना 15 मिनट की मीटिंग और कोडिंग।", exampleEn: "Discussing completed tasks and blockers.", exampleHi: "आज क्या करेंगे और क्या अड़चन है।", connectsTo: ["Working Increment"] },
        { id: "inc", name: "Working Increment", nameHi: "वर्किंग इंक्रीमेंट", roleEn: "Tested, potentially shippable software feature.", roleHi: "टेस्ट किया हुआ तैयार सॉफ़्टवेयर हिस्सा।", exampleEn: "Working Login module.", exampleHi: "तैयार लॉगिन फ़ीचर।", connectsTo: ["Sprint Review & Retrospective"] },
        { id: "rev", name: "Sprint Review & Retrospective", nameHi: "रिव्यू और रेट्रोस्पेक्टिव", roleEn: "Demo to stakeholders and team process improvement.", roleHi: "क्लाइंट को डेमो दिखाना और टीम द्वारा सुधार तय करना।", exampleEn: "Client feedback session.", exampleHi: "क्लाइंट फीडबैक और अगला स्प्रिंट।", connectsTo: [] },
      ],
    },
    "unit-1/u1-t5": {
      diagramType: "Software Process Model Selection Decision Tree",
      layout: "decision",
      sourceRef: "Standard Software Engineering Textbook Criteria",
      verified: true,
      overviewEn: "Decision flow for choosing Waterfall, Spiral, or Agile/Iterative models based on requirement stability and risk.",
      overviewHi: "आवश्यकता की स्थिरता और जोखिम के आधार पर सही प्रोसेस मॉडल चुनने का निर्णय चार्ट।",
      components: [
        { id: "req", name: "Analyze Project Requirements", nameHi: "प्रोजेक्ट आवश्यकताओं का विश्लेषण", roleEn: "Check clarity, size, budget, and timeline.", roleHi: "बजट, समय और आवश्यकताओं की स्पष्टता जांचना।", exampleEn: "Evaluating a college ERP vs startup app.", exampleHi: "सरकारी प्रोजेक्ट बनाम स्टार्टअप ऐप।", connectsTo: ["Requirements Stable?"] },
        { id: "stab", name: "Requirements Stable?", nameHi: "क्या आवश्यकताएं स्थिर हैं?", roleEn: "Decision node: Yes -> Waterfall; No -> Check Risk.", roleHi: "अगर ज़रूरतें तय हैं तो Waterfall, वरना Risk जांचें।", exampleEn: "Fixed-scope payroll system = Yes.", exampleHi: "निश्चित नियम वाला पेरोल सिस्टम = हाँ।", connectsTo: ["High Risk? (Spiral)", "Waterfall Model"] },
        { id: "wf", name: "Waterfall Model", nameHi: "वॉटरफॉल मॉडल", roleEn: "Best when requirements are clear and unlikely to change.", roleHi: "जब नियम और ज़रूरतें शुरू से बिल्कुल तय हों।", exampleEn: "Payroll or compliance software.", exampleHi: "पेरोल सिस्टम।", connectsTo: [] },
        { id: "risk", name: "High Risk? (Spiral)", nameHi: "क्या जोखिम बहुत ज़्यादा है?", roleEn: "If high technical/budget risk, use Spiral Model.", roleHi: "अधिक जोखिम वाले बड़े प्रोजेक्ट के लिए Spiral Model।", exampleEn: "Aerospace or defense software.", exampleHi: "रक्षा या अंतरिक्ष सॉफ़्टवेयर।", connectsTo: ["Agile / Iterative Model"] },
        { id: "ag", name: "Agile / Iterative Model", nameHi: "एजाइल / इटरेटिव मॉडल", roleEn: "Best for evolving requirements and fast delivery.", roleHi: "जब यूज़र की ज़रूरतें बार-बार बदलती हों।", exampleEn: "E-commerce or mobile apps.", exampleHi: "ई-कॉमर्स या मोबाइल ऐप।", connectsTo: [] },
      ],
    },
    "unit-4/u4-t1": {
      diagramType: "The Management Spectrum — 4 P's",
      layout: "hub",
      sourceRef: "Roger S. Pressman — Project Management Concepts",
      verified: true,
      overviewEn: "Effective software project management focuses on the 4 P's: People, Product, Process, and Project.",
      overviewHi: "सफल सॉफ़्टवेयर प्रोजेक्ट मैनेजमेंट 4 P's पर टिका होता है: People, Product, Process और Project।",
      components: [
        { id: "ppl", name: "1. People", nameHi: "People (लोग)", roleEn: "Most important factor: stakeholders, team leads, developers.", roleHi: "सबसे महत्वपूर्ण तत्व — टीम, मैनेजर और ग्राहक।", exampleEn: "Skilled full-stack developer and Scrum Master.", exampleHi: "अनुभवी डेवलपर और प्रोजेक्ट लीड।", connectsTo: ["2. Product"] },
        { id: "prd", name: "2. Product", nameHi: "Product (उत्पाद)", roleEn: "Defines software scope, objectives, and constraints.", roleHi: "सॉफ़्टवेयर का दायरा, उद्देश्य और सीमाएं तय करना।", exampleEn: "Scope document for an LMS.", exampleHi: "LMS वेबसाइट के फ़ीचर्स।", connectsTo: ["3. Process"] },
        { id: "prc", name: "3. Process", nameHi: "Process (प्रक्रिया)", roleEn: "Provides the framework of activities to build the product.", roleHi: "सॉफ़्टवेयर बनाने के चरण और कार्यप्रणाली।", exampleEn: "Agile Scrum framework.", exampleHi: "एजाइल स्क्रम प्रक्रिया।", connectsTo: ["4. Project"] },
        { id: "prj", name: "4. Project", nameHi: "Project (प्रोजेक्ट)", roleEn: "Planning and tracking schedule, budget, and risks.", roleHi: "समय, बजट और जोखिम की निगरानी और नियंत्रण।", exampleEn: "Tracking milestones with Gantt charts.", exampleHi: "गैंट चार्ट से डेडलाइन ट्रैक करना।", connectsTo: [] },
      ],
    },
    "unit-5/u5-t5": {
      diagramType: "CMMI 5 Maturity Levels Staircase",
      layout: "staircase",
      sourceRef: "SEI CMMI (Capability Maturity Model Integration)",
      verified: true,
      overviewEn: "Five evolutionary maturity levels from Level 1 (Initial) to Level 5 (Optimizing).",
      overviewHi: "CMMI के 5 परिपक्वता स्तर जो कंपनी की सॉफ़्टवेयर गुणवत्ता सुधार यात्रा दिखाते हैं।",
      components: [
        { id: "l1", name: "Level 1: Initial", nameHi: "स्तर 1: Initial (अव्यवस्थित)", roleEn: "Ad-hoc, unpredictable processes; success depends on individual effort.", roleHi: "कोई तय प्रक्रिया नहीं; सफलता व्यक्तिगत प्रयास पर निर्भर।", exampleEn: "Small team coding without formal docs.", exampleHi: "बिना प्लान के कोडिंग करना।", connectsTo: ["Level 2: Managed"] },
        { id: "l2", name: "Level 2: Managed", nameHi: "स्तर 2: Managed (प्रबंधित)", roleEn: "Basic project management tracks cost, schedule, and requirements.", roleHi: "प्रोजेक्ट स्तर पर लागत, समय और ज़रूरतें ट्रैक होती हैं।", exampleEn: "Using Jira and basic test plans.", exampleHi: "प्रोजेक्ट शेड्यूल और बजट ट्रैक करना।", connectsTo: ["Level 3: Defined"] },
        { id: "l3", name: "Level 3: Defined", nameHi: "स्तर 3: Defined (परिभाषित)", roleEn: "Standardized processes documented across the entire organization.", roleHi: "पूरी कंपनी के लिए मानक प्रक्रियाएं दस्तावेज़ में तय होती हैं।", exampleEn: "Company-wide coding & review standards.", exampleHi: "पूरी कंपनी के लिए समान नियम।", connectsTo: ["Level 4: Quantitatively Managed"] },
        { id: "l4", name: "Level 4: Quantitatively Managed", nameHi: "स्तर 4: मात्रात्मक प्रबंधन", roleEn: "Processes controlled using statistical metrics and quality data.", roleHi: "आंकड़ों और मेट्रिक्स से गुणवत्ता को मापा और नियंत्रित किया जाता है।", exampleEn: "Measuring defect density per KLOC.", exampleHi: "प्रति 1000 लाइन कोड में बग्स गिनना।", connectsTo: ["Level 5: Optimizing"] },
        { id: "l5", name: "Level 5: Optimizing", nameHi: "स्तर 5: Optimizing (निरंतर सुधार)", roleEn: "Continuous process improvement through innovation and feedback.", roleHi: "फीडबैक और नई तकनीक से लगातार प्रक्रिया में सुधार।", exampleEn: "Automated root-cause defect prevention.", exampleHi: "स्वचालित बग रोकथाम प्रणाली।", connectsTo: [] },
      ],
    },
  };

  function parseMermaidFallback(mermaidCode, topicTitle) {
    const nodesMap = new Map();
    const edges = [];
    String(mermaidCode || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((line) => {
        if (/^(flowchart|graph|sequenceDiagram|stateDiagram|classDiagram|erDiagram|subgraph|end)/i.test(line)) return;
        const m = line.match(/([A-Za-z0-9_]+)(?:\[([^\]]+)\]|\(([^)]+)\)|\{([^}]+)\})?\s*--+[>|.]*\s*(?:\|([^|]+)\|)?\s*([A-Za-z0-9_]+)(?:\[([^\]]+)\]|\(([^)]+)\)|\{([^}]+)\})?/);
        if (m) {
          const fromId = m[1];
          const fromLabel = (m[2] || m[3] || m[4] || fromId).trim();
          const toId = m[6];
          const toLabel = (m[7] || m[8] || m[9] || toId).trim();
          if (!nodesMap.has(fromId)) nodesMap.set(fromId, { id: fromId, label: fromLabel });
          if (!nodesMap.has(toId)) nodesMap.set(toId, { id: toId, label: toLabel });
          edges.push({ from: fromId, to: toId });
        }
      });

    const components = Array.from(nodesMap.values()).map((node) => {
      const targetNames = edges
        .filter((e) => e.from === node.id)
        .map((e) => nodesMap.get(e.to)?.label || e.to);
      return {
        id: node.id,
        name: node.label,
        nameHi: node.label,
        roleEn: `Key stage/element "${node.label}" in ${topicTitle}.`,
        roleHi: `${topicTitle} में "${node.label}" एक मुख्य चरण/घटक है।`,
        exampleEn: targetNames.length ? `Passes flow to ${targetNames.join(", ")}.` : "Completes this workflow path.",
        exampleHi: targetNames.length ? `यह आगे ${targetNames.join(", ")} से जुड़ता है।` : "यह इस प्रवाह का अंतिम चरण है।",
        connectsTo: targetNames,
      };
    });

    return {
      diagramType: "Topic Flow Diagram",
      layout: "flow",
      sourceRef: "AI-Generated Supplementary Diagram (Verify with Textbook)",
      verified: false,
      overviewEn: `Visual representation of ${topicTitle}.`,
      overviewHi: `${topicTitle} का आरेखीय विवरण।`,
      components,
    };
  }

  function getDiagramForTopic(material) {
    if (!material) return null;
    const key = `${material.unitId}/${material.topicId}`;
    if (VERIFIED_DIAGRAMS[key]) {
      return VERIFIED_DIAGRAMS[key];
    }
    if (window.AIStudyGuruDCCNDiagrams?.[key]) {
      return window.AIStudyGuruDCCNDiagrams[key];
    }
    const c = material.content || {};
    if (Array.isArray(c.diagramComponents) && c.diagramComponents.length > 0) {
      return {
        diagramType: c.diagramType || "Technical Diagram",
        layout: c.diagramLayout || "flow",
        sourceRef: c.sourceReference || "AI-Generated Supplementary Diagram (Verify with Textbook)",
        verified: false,
        overviewEn: c.definitionEn || "",
        overviewHi: c.definitionHi || "",
        components: c.diagramComponents,
      };
    }
    if (c.mermaidDiagram) {
      return parseMermaidFallback(c.mermaidDiagram, material.topicTitle || "Topic");
    }
    return null;
  }

  function wrapCanvasLines(ctx, text, maxW, maxLines) {
    const words = String(text || "").split(/\s+/);
    const out = [];
    let line = "";
    for (let i = 0; i < words.length; i += 1) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = words[i];
        if (out.length >= maxLines) break;
      } else {
        line = test;
      }
    }
    if (line && out.length < maxLines) out.push(line);
    return out;
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, S) {
    const head = 14 * S;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3 * S;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  }

  // Draws authentic student notebook paper + diagram onto any Canvas context
  function drawNotebookDiagramOnCanvas(ctx, diagram, box, S, activeIdx = -1, zoom = 1) {
    if (!diagram || !diagram.components || !diagram.components.length) return;
    const { x, y, w, h } = box;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // 1. Notebook white paper background
    ctx.fillStyle = "#fffdf7";
    ctx.fillRect(x, y, w, h);

    // 2. Light blue horizontal ruled lines
    ctx.strokeStyle = "#dbeafe";
    ctx.lineWidth = Math.max(1, 1.5 * S);
    const lineGap = 38 * S;
    for (let ly = y + lineGap; ly < y + h; ly += lineGap) {
      ctx.beginPath();
      ctx.moveTo(x, ly);
      ctx.lineTo(x + w, ly);
      ctx.stroke();
    }

    // 3. Red vertical notebook margin line
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 2 * S;
    ctx.beginPath();
    ctx.moveTo(x + 68 * S, y);
    ctx.lineTo(x + 68 * S, y + h);
    ctx.stroke();

    // 4. Notebook Header (Red Pen Title + Source Badge)
    ctx.fillStyle = "#dc2626";
    ctx.font = `bold ${Math.round(24 * S)}px "Segoe Print", "Comic Sans MS", cursive, sans-serif`;
    ctx.fillText(`Fig: ${diagram.diagramType}`, x + 84 * S, y + 34 * S);

    ctx.fillStyle = diagram.verified ? "#065f46" : "#9a3412";
    ctx.font = `bold ${Math.round(16 * S)}px Segoe UI, sans-serif`;
    ctx.fillText(diagram.verified ? `✓ Verified Textbook Convention (${diagram.sourceRef})` : `⚠ ${diagram.sourceRef}`, x + 84 * S, y + 58 * S);

    // Apply zoom centered on diagram area
    const comps = diagram.components;
    const n = comps.length;
    const areaX = x + 84 * S;
    const areaY = y + 76 * S;
    const areaW = w - 110 * S;
    const areaH = h - 94 * S;

    if (zoom !== 1) {
      let cx = areaX + areaW / 2;
      let cy = areaY + areaH / 2;
      if (activeIdx >= 0 && n > 1) {
        cx = areaX + ((activeIdx + 0.5) / n) * areaW;
      }
      ctx.translate(areaX + areaW / 2, areaY + areaH / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-cx, -cy);
    }

    const handFont = `"Segoe Print", "Comic Sans MS", cursive, sans-serif`;

    if (diagram.layout === "layers") {
      // Stacked horizontal layers (top-to-bottom or bottom-to-top)
      const layerH = Math.min(88 * S, (areaH - 20 * S) / n - 12 * S);
      const startY = areaY + (areaH - n * (layerH + 12 * S)) / 2;
      for (let i = 0; i < n; i += 1) {
        const comp = comps[n - 1 - i]; // Draw top layer first, bedrock at bottom
        const realIdx = n - 1 - i;
        const isActive = realIdx === activeIdx;
        const lx = areaX + 40 * S;
        const lw = areaW - 80 * S;
        const ly = startY + i * (layerH + 12 * S);

        ctx.fillStyle = isActive ? "#fef08a" : "#eff6ff";
        ctx.strokeStyle = isActive ? "#dc2626" : "#1d4ed8";
        ctx.lineWidth = (isActive ? 4 : 2.5) * S;
        ctx.fillRect(lx, ly, lw, layerH);
        ctx.strokeRect(lx, ly, lw, layerH);

        ctx.fillStyle = isActive ? "#dc2626" : "#1e293b";
        ctx.font = `bold ${Math.round(24 * S)}px ${handFont}`;
        ctx.fillText(comp.name, lx + 24 * S, ly + layerH * 0.55);
      }
    } else if (diagram.layout === "staircase") {
      const stepW = (areaW - 40 * S) / n;
      const stepH = (areaH - 40 * S) / n;
      comps.forEach((comp, i) => {
        const isActive = i === activeIdx;
        const sx = areaX + 16 * S + i * stepW;
        const sy = areaY + areaH - 20 * S - (i + 1) * stepH;
        const sw = stepW - 8 * S;
        const sh = (i + 1) * stepH;

        ctx.fillStyle = isActive ? "#fef08a" : "#eff6ff";
        ctx.strokeStyle = isActive ? "#dc2626" : "#1d4ed8";
        ctx.lineWidth = (isActive ? 4 : 2.5) * S;
        ctx.fillRect(sx, sy, sw, sh);
        ctx.strokeRect(sx, sy, sw, sh);

        ctx.fillStyle = isActive ? "#dc2626" : "#1e293b";
        ctx.font = `bold ${Math.round(18 * S)}px ${handFont}`;
        const lines = wrapCanvasLines(ctx, comp.name, sw - 16 * S, 3);
        lines.forEach((ln, li) => ctx.fillText(ln, sx + 10 * S, sy + 28 * S + li * 22 * S));
      });
    } else {
      // Flow / Hub / Decision neat horizontal-wrap boxes with hand-drawn style blue/red arrows
      const cols = Math.min(n, 3);
      const rows = Math.ceil(n / cols);
      const boxW = Math.min(340 * S, (areaW - (cols - 1) * 60 * S) / cols);
      const boxH = Math.min(130 * S, (areaH - (rows - 1) * 56 * S) / rows);
      const coords = [];

      for (let i = 0; i < n; i += 1) {
        const r = Math.floor(i / cols);
        const cIdx = i % cols;
        const bx = areaX + cIdx * (boxW + 56 * S) + 12 * S;
        const by = areaY + r * (boxH + 56 * S) + 16 * S;
        coords.push({ x: bx, y: by, w: boxW, h: boxH });
      }

      // Draw arrows first
      for (let i = 0; i < n - 1; i += 1) {
        const a = coords[i];
        const b = coords[i + 1];
        const sameRow = Math.floor(i / cols) === Math.floor((i + 1) / cols);
        const arrowColor = i === activeIdx ? "#dc2626" : "#1d4ed8";
        if (sameRow) {
          drawArrow(ctx, a.x + a.w, a.y + a.h / 2, b.x - 4 * S, b.y + b.h / 2, arrowColor, S);
        } else {
          drawArrow(ctx, a.x + a.w / 2, a.y + a.h, b.x + b.w / 2, b.y - 4 * S, arrowColor, S);
        }
      }

      // Draw boxes
      comps.forEach((comp, i) => {
        const { x: bx, y: by, w: bw, h: bh } = coords[i];
        const isActive = i === activeIdx;
        ctx.fillStyle = isActive ? "#fef08a" : "#ffffff";
        ctx.strokeStyle = isActive ? "#dc2626" : "#1d4ed8";
        ctx.lineWidth = (isActive ? 4 : 2.5) * S;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);

        ctx.fillStyle = isActive ? "#dc2626" : "#1e293b";
        ctx.font = `bold ${Math.round(20 * S)}px ${handFont}`;
        const lines = wrapCanvasLines(ctx, comp.name, bw - 20 * S, 3);
        lines.forEach((ln, li) => ctx.fillText(ln, bx + 12 * S, by + 34 * S + li * 25 * S));
      });
    }

    ctx.restore();
  }

  window.AIStudyGuruDiagrams = {
    SUBJECT_REGISTRY,
    getDiagramForTopic,
    drawNotebookDiagramOnCanvas,
  };
})();
