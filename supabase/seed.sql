-- SkillSync sample data. Safe to re-run: it replaces all *@skillsync.demo users and their data.
-- Every demo account uses the password:  Password123!
-- Run in the Supabase SQL editor, or automatically via `supabase db reset`.

delete from auth.users where email like '%@skillsync.demo';

do $seed$
declare
  pw text := extensions.crypt('Password123!', extensions.gen_salt('bf'));
  u record;
  uid uuid;
begin
  for u in
    select * from (values
      (1,  'Aarav Sharma',   'aarav',   'B.Tech', 3, 'Full-stack developer who loves building tools for students.',            'Evenings and weekends', array['JavaScript','React','Node.js','PostgreSQL']),
      (2,  'Priya Nair',     'priya',   'B.Tech', 3, 'ML enthusiast, currently working on NLP for education.',                 'Weekends',              array['Python','Machine Learning','NLP','TensorFlow']),
      (3,  'Rohan Mehta',    'rohan',   'B.Tech', 2, 'Mobile developer. Flutter and React Native.',                            'Flexible',              array['Flutter','React Native','Firebase','Dart']),
      (4,  'Ananya Iyer',    'ananya',  'B.Des',  3, 'UI/UX designer who also writes front-end code.',                         '10 hrs/week',           array['Figma','UI/UX','CSS','React']),
      (5,  'Karthik Reddy',  'karthik', 'B.Tech', 4, 'Backend and DevOps. Docker, CI/CD and cloud.',                           'Evenings',              array['Docker','AWS','Node.js','PostgreSQL','Linux']),
      (6,  'Sneha Kapoor',   'sneha',   'B.Sc',   2, 'Data analysis and visualisation.',                                       'Weekends',              array['Python','Pandas','SQL','Tableau']),
      (7,  'Vikram Singh',   'vikram',  'B.Tech', 4, 'Embedded systems and IoT.',                                              'Flexible',              array['C++','Arduino','IoT','Python']),
      (8,  'Meera Joshi',    'meera',   'MCA',    1, 'Cybersecurity learner and CTF player.',                                  '8 hrs/week',            array['Cybersecurity','Python','Linux','Networking']),
      (9,  'Arjun Das',      'arjun',   'B.Tech', 3, 'Game developer and 3D artist.',                                          'Weekends',              array['Unity','C#','Blender','Game Design']),
      (10, 'Divya Menon',    'divya',   'B.Tech', 2, 'Interested in web development and technical writing.',                   'Evenings',              array['HTML','CSS','JavaScript','Technical Writing']),
      (11, 'Imran Qureshi',  'imran',   'M.Tech', 1, 'Computer vision researcher.',                                            'Flexible',              array['Python','OpenCV','PyTorch','Computer Vision']),
      (12, 'Tanvi Bhatt',    'tanvi',   'B.Tech', 3, 'Product thinker. Roadmaps, user research, and a bit of code.',           '6 hrs/week',            array['Product Management','User Research','SQL','Figma'])
    ) as t(n, name, handle, degree, yr, bio, availability, skills)
  loop
    uid := ('00000000-0000-4000-8000-' || lpad(u.n::text, 12, '0'))::uuid;

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      u.handle || '@skillsync.demo', pw, now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('name', u.name), now(), now(), '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, 'email',
            jsonb_build_object('sub', uid::text, 'email', u.handle || '@skillsync.demo', 'email_verified', true),
            now(), now(), now());

    -- profile row was created by the on_auth_user_created trigger; fill in the details
    update public.profiles set
      college = 'Demo Institute of Technology', degree = u.degree, year = u.yr,
      bio = u.bio, availability = u.availability, skills = u.skills,
      github_url = 'https://github.com/' || u.handle
    where id = uid;
  end loop;
end
$seed$;

-- Projects ------------------------------------------------------------------
insert into public.projects (id, title, description, skills, status, lead_id, max_members, created_at) values
 ('10000000-0000-4000-8000-000000000001', 'AI Study Assistant',
  'An assistant that builds personalised study plans, generates quizzes from lecture notes and answers doubts using NLP.',
  array['Python','Machine Learning','NLP','React'], 'in_progress', '00000000-0000-4000-8000-000000000002', 5, now() - interval '20 days'),
 ('10000000-0000-4000-8000-000000000002', 'Smart Campus Navigator',
  'Mobile app for indoor and outdoor campus navigation with timetable integration, room finder and emergency alerts.',
  array['Flutter','Firebase','Google Maps API'], 'recruiting', '00000000-0000-4000-8000-000000000003', 4, now() - interval '15 days'),
 ('10000000-0000-4000-8000-000000000003', 'Virtual Study Rooms',
  'Real-time study rooms with video, a shared whiteboard and collaborative notes for remote group study.',
  array['React','Node.js','WebRTC','PostgreSQL'], 'recruiting', '00000000-0000-4000-8000-000000000001', 6, now() - interval '12 days'),
 ('10000000-0000-4000-8000-000000000004', 'Campus Event Hub',
  'One place for clubs to publish events, collect registrations, and send reminders. Includes organiser analytics.',
  array['React','PostgreSQL','UI/UX','Node.js'], 'planning', '00000000-0000-4000-8000-000000000004', 5, now() - interval '9 days'),
 ('10000000-0000-4000-8000-000000000005', 'Smart Attendance with QR',
  'Rotating-QR attendance system with real-time dashboards for faculty and automatic low-attendance alerts.',
  array['IoT','Python','Docker','PostgreSQL'], 'in_progress', '00000000-0000-4000-8000-000000000005', 4, now() - interval '30 days'),
 ('10000000-0000-4000-8000-000000000006', 'Open Notes Exchange',
  'A searchable, community-curated library of lecture notes with ratings and subject tags.',
  array['PostgreSQL','React','Technical Writing'], 'recruiting', '00000000-0000-4000-8000-000000000010', 5, now() - interval '5 days'),
 ('10000000-0000-4000-8000-000000000007', 'Campus Air-Quality Sensors',
  'Low-cost sensor network that publishes live air-quality readings on a public dashboard.',
  array['IoT','C++','Arduino','Tableau'], 'planning', '00000000-0000-4000-8000-000000000007', 4, now() - interval '3 days'),
 ('10000000-0000-4000-8000-000000000008', 'Hackathon Starter Kit',
  'A completed template repo and guide that helped 3 teams ship their first hackathon project.',
  array['JavaScript','Docker','Technical Writing'], 'completed', '00000000-0000-4000-8000-000000000001', 3, now() - interval '60 days');

-- Extra members (leads were added by trigger)
insert into public.project_members (project_id, user_id) values
 ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000011'),
 ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004'),
 ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000005'),
 ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000010'),
 ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000012'),
 ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000007'),
 ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000006'),
 ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000005'),
 ('10000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000010');

-- Requests (inserted directly so the notification triggers fire) --------------
insert into public.requests (type, from_id, to_id, project_id, message, status, created_at, responded_at) values
 ('join',   '00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'I can help with data cleaning and evaluation for the quiz generator.', 'pending', now() - interval '2 days', null),
 ('join',   '00000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'I have built Unity indoor-map prototypes before.', 'pending', now() - interval '1 day', null),
 ('join',   '00000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'Happy to review the WebRTC signalling for security issues.', 'pending', now() - interval '6 hours', null),
 ('collab', '00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', null, 'Would love to team up on a hackathon next month. I can handle product and research.', 'pending', now() - interval '3 hours', null),
 ('collab', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004', null, 'Need a designer for a side project, interested?', 'accepted', now() - interval '7 days', now() - interval '6 days'),
 ('join',   '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005', 'I can write the user docs.', 'rejected', now() - interval '10 days', now() - interval '9 days');

-- Shoutouts -----------------------------------------------------------------
insert into public.shoutouts (author_id, title, description, skills, category, urgency, deadline, status, created_at) values
 ('00000000-0000-4000-8000-000000000001', 'Need a UI/UX designer for hackathon',   'We have a 48-hour hackathon next week and need someone to design the main flows in Figma.', array['Figma','UI/UX'], 'startup', 'urgent', current_date + 5,  'active', now() - interval '1 day'),
 ('00000000-0000-4000-8000-000000000002', 'Looking for a React dev for a final-year project', 'Our ML project needs a clean dashboard to visualise model results.', array['React','JavaScript'], 'academic', 'high', current_date + 21, 'active', now() - interval '2 days'),
 ('00000000-0000-4000-8000-000000000003', 'Flutter testers wanted',               'Need 3 people to test the beta of our campus navigation app on Android and iOS.', array['Flutter','Testing'], 'personal', 'medium', current_date + 14, 'active', now() - interval '4 days'),
 ('00000000-0000-4000-8000-000000000008', 'Study buddy for CTF practice',          'Looking for someone to practise web exploitation challenges together once a week.', array['Cybersecurity','Linux'], 'personal', 'low', null, 'active', now() - interval '6 days'),
 ('00000000-0000-4000-8000-000000000005', 'Help writing a Dockerfile for a class project', 'Resolved, thanks everyone!', array['Docker'], 'academic', 'medium', current_date - 3, 'closed', now() - interval '12 days');

-- Resources -----------------------------------------------------------------
insert into public.resources (id, author_id, title, url, description, category, tags, created_at) values
 ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'The Odin Project', 'https://www.theodinproject.com', 'Free full-stack web development curriculum.', 'course', array['web','javascript'], now() - interval '20 days'),
 ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'fast.ai Practical Deep Learning', 'https://course.fast.ai', 'Top-down, code-first deep learning course.', 'course', array['ml','python'], now() - interval '18 days'),
 ('20000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000005', 'Docker Get Started', 'https://docs.docker.com/get-started/', 'Official hands-on introduction to containers.', 'article', array['docker','devops'], now() - interval '14 days'),
 ('20000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004', 'Figma for Beginners', 'https://www.youtube.com/results?search_query=figma+for+beginners', 'Video tutorials to learn Figma from scratch.', 'video', array['design','figma'], now() - interval '10 days'),
 ('20000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000006', 'PostgreSQL Tutorial', 'https://www.postgresqltutorial.com', 'Clear SQL and PostgreSQL tutorials with examples.', 'article', array['sql','postgres'], now() - interval '8 days'),
 ('20000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000008', 'OverTheWire Wargames', 'https://overthewire.org/wargames/', 'Learn security concepts by playing games.', 'tool', array['security','linux'], now() - interval '5 days');

insert into public.resource_votes (resource_id, user_id)
select r.id, u.id
from public.resources r
join public.profiles u on u.email like '%@skillsync.demo'
where (extract(epoch from r.created_at)::bigint + (right(u.id::text, 2))::int) % 3 <> 0;
