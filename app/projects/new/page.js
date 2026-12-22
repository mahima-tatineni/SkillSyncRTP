'use client';

import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { getSupabase } from '@/lib/supabase/client';
import ProjectForm from '@/components/ProjectForm';
import { Card, Container, PageHeader } from '@/components/common';

export default function NewProjectPage() {
  const { user } = useAuth();
  const router = useRouter();

  const create = async (values) => {
    const { data, error } = await getSupabase()
      .from('projects').insert({ ...values, lead_id: user.id }).select('id').single();
    if (error) return error.message;
    toast.success('Project created');
    router.push(`/projects/${data.id}`);
  };

  return (
    <Container className="max-w-2xl">
      <PageHeader title="New project" subtitle="You will be the project lead." />
      <Card><ProjectForm submitLabel="Create project" onSubmit={create} onCancel={() => router.back()} /></Card>
    </Container>
  );
}
