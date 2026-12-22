export interface SampleMessage {
  id: string;
  label: string;
  tag: string;
  text: string;
}

export const SAMPLE_MESSAGES: SampleMessage[] = [
  {
    id: 'vague',
    label: 'Short & Vague',
    tag: 'Zero-Guess Test',
    text: 'Build a modern website quickly.',
  },
  {
    id: 'conflicting',
    label: 'Conflicting Timeline',
    tag: 'Tension Detection',
    text: 'Hi! We need an e-commerce store with a custom booking portal. Please keep it simple & modern.\n\nLaunch Friday. Need 3 weeks for copy.',
  },
  {
    id: 'email',
    label: 'Long Email Thread',
    tag: 'PII & Highlighting',
    text: `Hi there,

Hope your week is going well! Thanks again for jumping on the quick intro call yesterday.

We run Northwind Bakery in Austin, TX and need a 5-page website (Home, Menu, Catering, About, Contact) with a catering inquiry form and an easy way for staff to post weekly menu updates. We want a clean and modern feel, with a soft launch before our summer festival on June 15.

Our budget is around $2,500. Let me know what you think about next steps!

You can reach me at 555-234-5678 or maya@northwindbakery.example.

Thanks so much,
Maya Patel
Owner, Northwind Bakery`,
  },
];
