import { Container, PageHeader, Card } from '@/components/common';

export const metadata = { title: 'Help - SkillSync' };

const faqs = [
  ['How do I get started?', 'Create an account, then complete your profile with your skills and a short bio. A good profile is what helps other students find you.'],
  ['How do I join a project?', 'Open any project that is recruiting and press "Request to join". The project lead gets a notification and can accept or decline. When accepted, you appear in the member list.'],
  ['How do I start my own project?', 'Go to Projects → New project. Describe it, list the skills you need and set how many members you want. You become the lead automatically.'],
  ['What is a collaboration request?', 'It is a direct message to another student ("let\'s work together") without tying it to a project. You can send one from their profile in People.'],
  ['What are Shoutouts?', 'Quick posts asking for a specific skill, such as a designer for a hackathon. Others can see them and reach out. Close a shoutout when you have found someone.'],
  ['Where do I see my requests?', 'On the Requests page: incoming requests you can accept or decline, and outgoing requests you can cancel. Bell notifications link there too.'],
  ['I did not receive a confirmation email.', 'Check your spam folder. If the problem continues, ask the site administrator to verify your account.'],
];

export default function Help() {
  return (
    <Container className="max-w-3xl">
      <PageHeader title="Help Center" subtitle="Answers to common questions" />
      <div className="space-y-3">
        {faqs.map(([q, a]) => (
          <Card key={q} className="p-0">
            <details className="group p-5">
              <summary className="cursor-pointer list-none font-medium text-white marker:hidden">{q}</summary>
              <p className="mt-3 text-gray-300">{a}</p>
            </details>
          </Card>
        ))}
      </div>
    </Container>
  );
}
