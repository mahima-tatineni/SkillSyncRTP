import Link from 'next/link';
import { Users } from 'lucide-react';
import { Badge, Card, SkillTags } from '@/components/common';
import { PROJECT_STATUS } from '@/lib/constants';

export default function ProjectCard({ project, mySkills = [] }) {
  const st = PROJECT_STATUS[project.status];
  const count = project.project_members?.[0]?.count ?? 0;
  return (
    <Link href={`/projects/${project.id}`} className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-2xl">
      <Card className="flex h-full flex-col transition-colors hover:border-indigo-400/60 hover:bg-gray-800">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-white">{project.title}</h3>
          <Badge className={st.cls}>{st.label}</Badge>
        </div>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-gray-300">{project.description}</p>
        <div className="mt-4"><SkillTags skills={project.skills} highlight={mySkills} /></div>
        <div className="mt-4 flex items-center justify-between text-xs text-gray-400">
          <span>Led by {project.lead?.name ?? 'Unknown'}</span>
          <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{count}/{project.max_members}</span>
        </div>
      </Card>
    </Link>
  );
}
