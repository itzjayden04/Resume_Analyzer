"""Vocabulary used by generate_corpus.py to write synthetic training resumes.

Each job field has:
  titles  - job titles
  degrees - fields of study
  skills  - tools and competencies
  duties  - resume bullet points

Keep every list varied: the classifier can only learn words that appear here.
"""

DOMAINS = {
    "Software Engineering": {
        "titles": ["Software Engineer", "Backend Developer", "Full Stack Developer", "Mobile App Developer", "Web Developer", "Java Developer"],
        "degrees": ["Computer Science", "Software Engineering", "Information Systems"],
        "skills": ["Java", "JavaScript", "TypeScript", "React", "Node.js", "Spring Boot", "Django", "REST APIs", "Git", "Docker", "Kubernetes", "PostgreSQL", "MongoDB", "HTML", "CSS", "C#", "Flutter", "Kotlin", "unit testing", "microservices"],
        "duties": ["Developed REST APIs consumed by web and mobile clients", "Refactored a legacy monolith into microservices", "Wrote unit and integration tests to raise code coverage", "Reviewed pull requests and enforced coding standards", "Built responsive frontend components for the customer portal", "Optimised database queries to cut page load time", "Implemented login and authorisation for the application", "Shipped new mobile app features to the Play Store and App Store", "Fixed production bugs and wrote technical documentation", "Automated builds and releases with a CI/CD pipeline", "Designed object oriented modules and reusable libraries", "Integrated third party payment gateways into the backend", "Collaborated with product owners in agile sprints", "Migrated the codebase to a newer framework version"],
    },
    "Data Science & Analytics": {
        "titles": ["Data Scientist", "Data Analyst", "Machine Learning Engineer", "Business Intelligence Analyst", "Data Engineer", "Research Analyst"],
        "degrees": ["Data Science", "Statistics", "Applied Mathematics"],
        "skills": ["Python", "R", "SQL", "pandas", "scikit-learn", "TensorFlow", "PyTorch", "Tableau", "Power BI", "machine learning", "deep learning", "natural language processing", "statistics", "Spark", "Airflow", "data visualization", "A/B testing", "forecasting", "ETL", "NumPy"],
        "duties": ["Trained machine learning models to predict customer churn", "Built dashboards to track key business metrics", "Cleaned and transformed large datasets for analysis", "Designed A/B tests and measured statistical significance", "Deployed a recommendation model to production", "Developed ETL pipelines feeding the data warehouse", "Performed exploratory data analysis and presented insights", "Applied text classification to customer feedback", "Forecast demand using time series models", "Engineered features and tuned hyperparameters", "Wrote complex SQL queries to answer business questions", "Segmented users with clustering algorithms", "Automated weekly analytics reports for management", "Evaluated model accuracy, precision and recall"],
    },
    "IT & Cybersecurity": {
        "titles": ["Network Engineer", "System Administrator", "IT Support Specialist", "Security Analyst", "Cloud Engineer", "Helpdesk Technician"],
        "degrees": ["Information Technology", "Network Security", "Computer Networking"],
        "skills": ["Linux", "Windows Server", "Active Directory", "Cisco", "TCP/IP", "firewalls", "VPN", "AWS", "Azure", "SIEM", "Splunk", "penetration testing", "incident response", "VMware", "PowerShell", "ITIL", "network security", "Wireshark", "Office 365", "troubleshooting"],
        "duties": ["Configured routers, switches and firewalls across branch offices", "Resolved helpdesk tickets for hardware and software faults", "Monitored security alerts and investigated intrusions", "Managed user accounts and permissions in Active Directory", "Performed vulnerability scans and patched servers", "Maintained backups and tested disaster recovery", "Migrated on premise servers to the cloud", "Installed and imaged laptops and printers for staff", "Hardened Linux servers against known threats", "Wrote incident reports and updated security policies", "Upgraded network infrastructure with minimal downtime", "Provided remote and onsite technical support to end users", "Administered virtual machines and storage", "Ran phishing awareness training for employees"],
    },
    "Finance & Accounting": {
        "titles": ["Accountant", "Financial Analyst", "Auditor", "Accounts Executive", "Bank Officer", "Tax Associate"],
        "degrees": ["Accounting", "Finance", "Banking and Finance"],
        "skills": ["financial reporting", "bookkeeping", "QuickBooks", "SAP", "accounts payable", "accounts receivable", "auditing", "taxation", "budgeting", "financial modelling", "Excel", "IFRS", "general ledger", "payroll", "reconciliation", "ACCA", "risk management", "valuation", "Xero", "cost control"],
        "duties": ["Prepared monthly financial statements and balance sheets", "Reconciled bank accounts and general ledger entries", "Processed accounts payable and receivable invoices", "Conducted internal audits and documented control weaknesses", "Filed corporate tax returns before statutory deadlines", "Built financial models to value acquisition targets", "Monitored budgets and explained cost variances", "Assessed credit risk of loan applications", "Assisted external auditors during year end closing", "Prepared cash flow forecasts for the finance director", "Handled petty cash and staff expense claims", "Analysed investment portfolios and market returns", "Maintained fixed asset registers and depreciation schedules", "Ensured compliance with accounting standards"],
    },
    "Human Resources": {
        "titles": ["HR Executive", "Recruiter", "HR Manager", "Talent Acquisition Specialist", "HR Generalist", "Training Coordinator"],
        "degrees": ["Human Resource Management", "Industrial Psychology", "Business Administration"],
        "skills": ["recruitment", "onboarding", "employee relations", "performance management", "payroll", "HRIS", "talent acquisition", "interviewing", "labour law", "Workday", "compensation and benefits", "training and development", "employee engagement", "workforce planning", "conflict resolution", "SAP SuccessFactors"],
        "duties": ["Screened applicants and scheduled interviews", "Conducted orientation for new employees", "Handled employee grievances and disciplinary cases", "Administered leave, benefits and medical claims", "Sourced candidates through job portals and career fairs", "Coordinated annual performance appraisals", "Updated the employee handbook and HR policies", "Organised staff training and engagement activities", "Maintained personnel records in the HR system", "Advised managers on labour law compliance", "Reduced staff turnover through retention programmes", "Negotiated job offers and prepared employment contracts", "Planned headcount with department heads", "Ran exit interviews and reported attrition trends"],
    },
    "Sales & Marketing": {
        "titles": ["Marketing Executive", "Sales Manager", "Digital Marketing Specialist", "Account Manager", "Business Development Executive", "Sales Representative"],
        "degrees": ["Marketing", "Business Administration", "Mass Communication"],
        "skills": ["SEO", "Google Analytics", "Google Ads", "social media marketing", "content marketing", "CRM", "Salesforce", "lead generation", "negotiation", "copywriting", "email marketing", "market research", "branding", "HubSpot", "B2B sales", "campaign management", "public relations", "key account management"],
        "duties": ["Exceeded quarterly sales targets in the assigned territory", "Planned social media campaigns that grew followers", "Generated leads through cold calls and networking events", "Managed key client accounts and renewed contracts", "Improved organic search ranking of the company website", "Ran paid advertising campaigns within budget", "Conducted market research on competitors and customer needs", "Launched new products with the brand team", "Wrote marketing copy for newsletters and brochures", "Presented sales proposals and closed deals", "Tracked the sales pipeline in the CRM", "Organised roadshows, promotions and exhibitions", "Built relationships with distributors and retailers", "Measured campaign conversion and return on ad spend"],
    },
    "Healthcare": {
        "titles": ["Registered Nurse", "Pharmacist", "Medical Officer", "Physiotherapist", "Medical Laboratory Technologist", "Clinic Assistant"],
        "degrees": ["Nursing", "Pharmacy", "Medicine"],
        "skills": ["patient care", "CPR", "vital signs", "medication administration", "phlebotomy", "electronic health records", "infection control", "triage", "wound care", "first aid", "patient assessment", "clinical research", "BLS", "ACLS", "patient education", "HIPAA"],
        "duties": ["Administered medication and monitored vital signs", "Assessed patients and updated care plans", "Dispensed prescriptions and counselled patients on dosage", "Assisted doctors during surgical procedures", "Collected blood samples for laboratory testing", "Provided bedside care in a busy hospital ward", "Followed infection control and hygiene protocols", "Triaged emergency department patients", "Educated families about treatment and recovery", "Documented clinical notes in electronic health records", "Developed rehabilitation exercises for injured patients", "Registered patients and scheduled clinic appointments", "Checked drug interactions with physicians", "Supervised nursing students on clinical rotation"],
    },
    "Education": {
        "titles": ["Teacher", "Lecturer", "Tutor", "Kindergarten Teacher", "Teaching Assistant", "School Principal"],
        "degrees": ["Education", "English Literature", "Early Childhood Education"],
        "skills": ["lesson planning", "classroom management", "curriculum development", "student assessment", "tutoring", "special education", "e-learning", "Google Classroom", "Moodle", "public speaking", "mentoring", "child development", "TESOL", "instructional design"],
        "duties": ["Taught mathematics and science to secondary school students", "Prepared lesson plans aligned with the national syllabus", "Graded examinations and gave feedback to pupils", "Met parents to discuss student progress", "Managed a classroom of thirty children", "Developed curriculum and learning materials", "Supervised undergraduate final year projects", "Organised co-curricular activities and school trips", "Supported pupils with special learning needs", "Delivered lectures and tutorials to university students", "Used online learning platforms for remote lessons", "Coached students for the debate competition", "Improved exam pass rates through remedial classes", "Trained new teachers in classroom techniques"],
    },
    "Engineering": {
        "titles": ["Mechanical Engineer", "Civil Engineer", "Electrical Engineer", "Site Engineer", "Process Engineer", "Quality Engineer"],
        "degrees": ["Mechanical Engineering", "Civil Engineering", "Electrical Engineering"],
        "skills": ["AutoCAD", "SolidWorks", "MATLAB", "PLC", "Six Sigma", "lean manufacturing", "quality control", "structural analysis", "CNC", "project scheduling", "Primavera", "HVAC", "circuit design", "preventive maintenance", "occupational safety", "ANSYS", "Revit", "GD&T"],
        "duties": ["Designed mechanical components and produced engineering drawings", "Supervised contractors at the construction site", "Performed structural calculations for reinforced concrete beams", "Commissioned electrical panels and control systems", "Reduced machine downtime through preventive maintenance", "Inspected materials for compliance with specifications", "Improved production line yield and reduced scrap", "Prepared tender documents and bills of quantities", "Programmed PLC controllers for factory automation", "Carried out root cause analysis of equipment failures", "Ran finite element simulation on load bearing parts", "Enforced safety procedures on the plant floor", "Tested prototypes and recorded tolerances", "Coordinated piping and ventilation installation"],
    },
    "Design & Creative": {
        "titles": ["Graphic Designer", "UI/UX Designer", "Video Editor", "Art Director", "Interior Designer", "Animator"],
        "degrees": ["Graphic Design", "Multimedia", "Fine Arts"],
        "skills": ["Photoshop", "Illustrator", "InDesign", "Figma", "Premiere Pro", "After Effects", "typography", "wireframing", "prototyping", "user research", "video editing", "illustration", "photography", "Sketch", "Blender", "motion graphics", "Canva"],
        "duties": ["Designed logos, posters and packaging for clients", "Created wireframes and interactive prototypes", "Edited promotional videos with sound and colour grading", "Conducted usability testing and refined user flows", "Produced illustrations for print and digital media", "Developed visual identity guidelines for the brand", "Animated characters for a short film", "Photographed products for the online catalogue", "Built a design system of reusable interface elements", "Prepared mood boards and concept sketches", "Laid out magazines and annual reports", "Rendered interior spaces and selected furnishings", "Presented creative concepts to the art director", "Prepared artwork files for printing"],
    },
    "Hospitality & Culinary": {
        "titles": ["Chef", "Restaurant Manager", "Hotel Receptionist", "Barista", "Event Coordinator", "Kitchen Assistant"],
        "degrees": ["Hospitality Management", "Culinary Arts", "Tourism Management"],
        "skills": ["food preparation", "food safety", "menu planning", "guest relations", "inventory management", "HACCP", "customer service", "event planning", "reservations", "POS systems", "catering", "housekeeping", "baking", "Opera PMS", "bartending"],
        "duties": ["Prepared dishes according to standard recipes", "Welcomed hotel guests and handled check in and check out", "Planned seasonal menus and controlled food cost", "Supervised kitchen staff during dinner service", "Maintained cleanliness to food hygiene standards", "Resolved guest complaints politely and quickly", "Coordinated weddings and banquets", "Took orders and served meals to diners", "Ordered ingredients and checked deliveries", "Brewed coffee and trained new baristas", "Managed room reservations and occupancy", "Balanced the cashier drawer after each shift", "Scheduled waiters and housekeeping shifts", "Baked bread and pastries for the breakfast buffet"],
    },
    "Legal": {
        "titles": ["Lawyer", "Paralegal", "Legal Counsel", "Legal Assistant", "Compliance Officer", "Associate Attorney"],
        "degrees": ["Law", "Legal Studies", "Jurisprudence"],
        "skills": ["legal research", "contract drafting", "litigation", "legal writing", "corporate law", "regulatory compliance", "due diligence", "intellectual property", "case management", "mediation", "Westlaw", "LexisNexis", "conveyancing", "contract negotiation"],
        "duties": ["Drafted contracts, affidavits and pleadings", "Represented clients in court hearings", "Researched case law and statutes for litigation", "Advised the board on regulatory compliance", "Conducted due diligence for mergers and acquisitions", "Prepared trial bundles and witness statements", "Negotiated settlements with opposing counsel", "Registered trademarks and patents", "Reviewed tenancy and sale agreements", "Filed documents with the court registry", "Interviewed clients and summarised legal issues", "Monitored anti money laundering obligations", "Managed case files and hearing dates", "Handled property transfer and conveyancing matters"],
    },
}

# Wording that appears in every field, so it must not help the classifier.
SHARED_SKILLS = ["communication", "teamwork", "leadership", "Microsoft Office", "Excel", "time management",
                 "problem solving", "project management", "customer service", "report writing", "presentation"]
SHARED_DUTIES = ["Prepared weekly reports for management", "Worked closely with other departments", "Trained and mentored junior staff",
                 "Improved team efficiency by streamlining processes", "Handled customer enquiries professionally",
                 "Managed multiple projects under tight deadlines", "Attended meetings and recorded action items",
                 "Received an award for outstanding performance", "Supported the manager in daily operations"]
SUMMARIES = ["Motivated {t} with {y} years of experience.", "Detail oriented professional seeking a role as {t}.",
             "Reliable team player with {y} years in the industry.", "Results driven {t} who enjoys solving problems.",
             "Hardworking graduate looking for a challenging position."]
