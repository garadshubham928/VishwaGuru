"""Curated Indian-context learning domains, subtopics, and verified official reference portals."""

TOPICS = [
    {
        "id": "science",
        "title": "Science",
        "icon": "flask",
        "tagline": "Physics, Biology, Chemistry, Space & Environment from first principles",
        "accent": "teal",
        "subtopics": [
            {"id": "biology", "title": "Biology", "hint": "Cell structure, Genetics, Human Physiology, Photosynthesis"},
            {"id": "physics", "title": "Physics", "hint": "Mechanics, Thermodynamics, Optics, Electromagnetism"},
            {"id": "chemistry", "title": "Chemistry", "hint": "Atomic Structure, Organic Reactions, Periodic Table"},
            {"id": "space-isro", "title": "Space & ISRO", "hint": "Orbits, Launch Vehicles (PSLV/LVM3), Chandrayaan & Aditya-L1"},
            {"id": "environment", "title": "Environment & Ecology", "hint": "Climate Change, Biodiversity Hotspots, Carbon Cycle"},
        ],
        "reference_links": [
            {"title": "NCERT Official Textbooks (PDF)", "source": "NCERT", "url": "https://ncert.nic.in/textbook.php", "type": "PDF Portal"},
            {"title": "OpenStax Free Science Textbooks", "source": "OpenStax", "url": "https://openstax.org/subjects/science", "type": "Free PDFs"},
            {"title": "Khan Academy Science Library", "source": "Khan Academy", "url": "https://www.khanacademy.org/science", "type": "Interactive"},
        ],
    },
    {
        "id": "engineering",
        "title": "Engineering",
        "icon": "cpu",
        "tagline": "IIT-grade CS, System Design, Core Engineering & AI/ML concepts",
        "accent": "indigo",
        "subtopics": [
            {"id": "dsa", "title": "Data Structures & Algorithms", "hint": "Arrays, Trees, Graphs, Dynamic Programming, Big-O"},
            {"id": "system-design", "title": "System Design", "hint": "Load Balancing, Caching, Sharding, Kafka & Microservices"},
            {"id": "os", "title": "Operating Systems", "hint": "Processes, Threads, Deadlocks, Virtual Memory, Scheduling"},
            {"id": "dbms", "title": "DBMS & SQL", "hint": "Normalization, Indexing, ACID Transactions, B+ Trees"},
            {"id": "ai-ml", "title": "AI & Machine Learning", "hint": "Backpropagation, Transformers, RAG, Evaluation Metrics"},
            {"id": "networks", "title": "Computer Networks", "hint": "TCP/IP, HTTP/3, DNS, TLS Handshake, Congestion Control"},
        ],
        "reference_links": [
            {"title": "NPTEL IIT Lecture Notes & PDFs", "source": "NPTEL / IIT", "url": "https://nptel.ac.in/courses", "type": "IIT Notes"},
            {"title": "MIT OpenCourseWare EECS", "source": "MIT OCW", "url": "https://ocw.mit.edu/search/?d=Electrical%20Engineering%20and%20Computer%20Science", "type": "PDF Notes"},
            {"title": "System Design Primer (GitHub)", "source": "Open Source", "url": "https://github.com/donnemartin/system-design-primer", "type": "Study Guide"},
        ],
    },
    {
        "id": "mpsc-upsc",
        "title": "MPSC & UPSC",
        "icon": "landmark",
        "tagline": "Prelims + Mains prep in Marathi, Hindi, English & regional languages",
        "accent": "saffron",
        "subtopics": [
            {"id": "indian-polity", "title": "Indian Polity & Constitution", "hint": "Fundamental Rights, DPSP, Parliament, Amendments"},
            {"id": "maharashtra-history", "title": "Maharashtra History & Reformers", "hint": "Chhatrapati Shivaji Maharaj, Social Reformers, Samyukta Maharashtra"},
            {"id": "maharashtra-geography", "title": "Maharashtra & India Geography", "hint": "Sahyadri, Rivers, Monsoon, Soils & Agriculture"},
            {"id": "indian-economy", "title": "Indian Economy & Budget", "hint": "Inflation, RBI Policy, Fiscal Deficit, GST & Five-Year Plans"},
            {"id": "csat-aptitude", "title": "CSAT & Reasoning", "hint": "Comprehension, Ratios, Percentages, Syllogisms"},
            {"id": "current-affairs", "title": "Current Affairs & Governance", "hint": "Schemes, International Summits, Science & Tech Updates"},
        ],
        "reference_links": [
            {"title": "MPSC Official Syllabus & Question Papers", "source": "MPSC", "url": "https://mpsc.gov.in/", "type": "Official PDF"},
            {"title": "eBalbharati Maharashtra State Books (PDF)", "source": "Balbharati", "url": "https://books.ebalbharati.in/", "type": "Marathi PDFs"},
            {"title": "UPSC Previous Year Question Papers", "source": "UPSC", "url": "https://upsc.gov.in/examinations/previous-question-papers", "type": "Official PDF"},
        ],
    },
    {
        "id": "politics",
        "title": "Politics & Civics",
        "icon": "scale",
        "tagline": "Understand Indian democracy, elections, diplomacy & public policy clearly",
        "accent": "rose",
        "subtopics": [
            {"id": "parliament", "title": "Indian Parliament & Elections", "hint": "Lok Sabha, Rajya Sabha, How a Bill Becomes Law, ECI"},
            {"id": "foreign-policy", "title": "India's Foreign Policy", "hint": "Neighborhood First, QUAD, BRICS, Strategic Autonomy"},
            {"id": "federalism", "title": "Federalism & Judiciary", "hint": "Centre-State Relations, Supreme Court, Basic Structure"},
            {"id": "public-policy", "title": "Public Policy & Welfare", "hint": "DPI (UPI/Aadhaar), Health Policy, Education NEP 2020"},
            {"id": "geopolitics", "title": "Global Geopolitics", "hint": "UN Security Council, Semiconductors, Energy Security"},
        ],
        "reference_links": [
            {"title": "PRS Legislative Research (Bill Summaries)", "source": "PRS India", "url": "https://prsindia.org/", "type": "Policy Briefs"},
            {"title": "Constitution of India (Official PDF)", "source": "India Code", "url": "https://legislative.gov.in/constitution-of-india/", "type": "Official PDF"},
            {"title": "PIB Press Releases & Explainers", "source": "PIB India", "url": "https://pib.gov.in/", "type": "Official"},
        ],
    },
    {
        "id": "mathematics",
        "title": "Mathematics",
        "icon": "sigma",
        "tagline": "Intuition-first math for JEE, GATE, ML & everyday problem solving",
        "accent": "teal",
        "subtopics": [
            {"id": "linear-algebra", "title": "Linear Algebra", "hint": "Vectors, Matrices, Eigenvalues, SVD for ML"},
            {"id": "calculus", "title": "Calculus", "hint": "Limits, Derivatives, Gradients, Integration"},
            {"id": "probability", "title": "Probability & Statistics", "hint": "Bayes Theorem, Distributions, Hypothesis Testing"},
            {"id": "discrete-math", "title": "Discrete Mathematics", "hint": "Logic, Combinatorics, Graph Theory, Induction"},
        ],
        "reference_links": [
            {"title": "OpenStax Free Math Textbooks", "source": "OpenStax", "url": "https://openstax.org/subjects/math", "type": "Free PDFs"},
            {"title": "Paul's Online Math Notes", "source": "Lamar Univ", "url": "https://tutorial.math.lamar.edu/", "type": "Notes PDF"},
            {"title": "Khan Academy Mathematics", "source": "Khan Academy", "url": "https://www.khanacademy.org/math", "type": "Interactive"},
        ],
    },
    {
        "id": "finance",
        "title": "Finance & Business",
        "icon": "trending",
        "tagline": "Personal finance, markets, macroeconomics & startup fundamentals",
        "accent": "saffron",
        "subtopics": [
            {"id": "personal-finance", "title": "Personal Finance & SIP", "hint": "Compounding, Index Funds, Tax Planning, Emergency Fund"},
            {"id": "stock-market", "title": "Stock Market Basics", "hint": "P/E Ratio, Balance Sheets, NSE/BSE, Valuation"},
            {"id": "macroeconomics", "title": "Macroeconomics & RBI", "hint": "Repo Rate, GDP, Bond Yields, Forex Reserves"},
            {"id": "startup-strategy", "title": "Startup & Product Strategy", "hint": "Unit Economics, CAC/LTV, GTM, Fundraising"},
        ],
        "reference_links": [
            {"title": "Zerodha Varsity Free Modules & PDFs", "source": "Varsity", "url": "https://zerodha.com/varsity/", "type": "Free PDFs"},
            {"title": "RBI Financial Education Portal", "source": "RBI", "url": "https://www.rbi.org.in/FinancialEducation/", "type": "Official"},
            {"title": "SEBI Investor Awareness Guides", "source": "SEBI", "url": "https://investor.sebi.gov.in/", "type": "Guides"},
        ],
    },
    {
        "id": "law",
        "title": "Law & Constitution",
        "icon": "book",
        "tagline": "Indian legal literacy, new criminal codes & fundamental rights",
        "accent": "indigo",
        "subtopics": [
            {"id": "fundamental-rights", "title": "Fundamental Rights & Writs", "hint": "Articles 14-32, Habeas Corpus, Privacy Rights"},
            {"id": "criminal-law", "title": "BNS & Criminal Justice", "hint": "Key Reforms in Bharatiya Nyaya Sanhita, FIR Rights"},
            {"id": "cyber-law", "title": "Cyber & DPDP Data Law", "hint": "Digital Personal Data Protection Act, IT Act Basics"},
            {"id": "contract-law", "title": "Contracts & Consumer Rights", "hint": "Indian Contract Act, Consumer Protection Forum"},
        ],
        "reference_links": [
            {"title": "India Code Central Acts Repository", "source": "Govt of India", "url": "https://www.indiacode.nic.in/", "type": "Official PDFs"},
            {"title": "Supreme Court of India Reports", "source": "SCI", "url": "https://main.sci.gov.in/", "type": "Judgments"},
        ],
    },
    {
        "id": "health",
        "title": "Medicine & Health",
        "icon": "heart",
        "tagline": "Human body, nutrition, physiology & practical health literacy",
        "accent": "rose",
        "subtopics": [
            {"id": "anatomy", "title": "Human Anatomy & Organs", "hint": "Heart, Brain, Lungs, Kidneys, Nervous System"},
            {"id": "nutrition", "title": "Nutrition & Metabolism", "hint": "Macros, Micronutrients, Insulin, Gut Microbiome"},
            {"id": "immunology", "title": "Immunity & Vaccines", "hint": "Innate vs Adaptive Immunity, How Vaccines Work"},
            {"id": "public-health", "title": "Public Health & Mental Wellness", "hint": "Epidemiology, Sleep Science, Stress Physiology"},
        ],
        "reference_links": [
            {"title": "MedlinePlus Trusted Health Topics", "source": "NIH / NLM", "url": "https://medlineplus.gov/", "type": "Reference"},
            {"title": "WHO Health Topics & Fact Sheets", "source": "WHO", "url": "https://www.who.int/health-topics", "type": "Official PDFs"},
        ],
    },
]


def get_topic_by_id(topic_id: str | None):
    if not topic_id:
        return None
    for t in TOPICS:
        if t["id"] == topic_id:
            return t
    return None
