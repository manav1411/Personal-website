type Experience = {
    title: string;
    year: string;
    details: string[];
  };
  
  const experiences: Experience[] = [
    {
      title: 'Sportsbet – Graduate Software Engineer',
      year: '2026 – Present',
      details: [
        'Rotating across engineering teams in the Technology Graduate Program, currently working with the Security team.',
        'In my first rotation I shipped backend changes to AWS-hosted services, helped run production releases, and kept them observable with New Relic.',
        'Wrote an internal engineering blog post on why code coverage is a proxy, not a goal, and how to write meaningful tests with AI.',
      ],
    },
    {
      title: 'Macquarie Telecom – Tier 1 Engineer',
      year: '2025 – 2026',
      details: [
        'Monitored and supported customer cloud (Azure and private cloud) and data centre infrastructure, resolving incidents within SLAs.',
        'Supported the SOC by triaging Microsoft Sentinel alerts, investigating suspicious sign-ins with KQL, and following up with customers.',
      ],
    },
    {
      title: 'Mira – Contract Development',
      year: '2024',
      details: [
        'Helped build an MVP google-calendar integrated tool to improve task management and scheduling.',
        'I worked on the frontend and backend, using Supabase, Next.js, and Tailwind to build the application.',
      ],
    },
    {
      title: 'GreenCollar – Software Engineer Internship',
      year: '2023',
      details: [
        'I developed a tool that automates imagery acquisition, by interfacing with external APIs.',
        'My Python and React application reduced the data collection process by up to 40%.',
      ],
    },
  ];

export default experiences;
