
-- Quiz categories
CREATE TABLE public.quiz_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.quiz_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read quiz categories" ON public.quiz_categories FOR SELECT TO authenticated USING (true);

-- Quiz questions
CREATE TABLE public.quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.quiz_categories(id) ON DELETE CASCADE,
  audience text NOT NULL DEFAULT 'adulto',
  question text NOT NULL,
  answer_type text NOT NULL DEFAULT 'single',
  option_a text NOT NULL,
  option_b text NOT NULL,
  option_c text,
  option_d text,
  correct_answers text NOT NULL,
  explanation text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read active quiz questions" ON public.quiz_questions FOR SELECT TO authenticated USING (is_active = true);

-- User quiz answers (tracks what user answered)
CREATE TABLE public.quiz_user_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  question_id uuid NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
  selected_answers text NOT NULL,
  is_correct boolean NOT NULL,
  points_earned integer NOT NULL DEFAULT 0,
  answered_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.quiz_user_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own answers" ON public.quiz_user_answers FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own answers" ON public.quiz_user_answers FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Avatars (admin creates these)
CREATE TABLE public.avatars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  image_url text,
  group_type text NOT NULL DEFAULT 'quiz_points',
  min_points integer NOT NULL DEFAULT 0,
  min_annual_return numeric,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.avatars ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read active avatars" ON public.avatars FOR SELECT TO authenticated USING (is_active = true);

-- User earned avatars
CREATE TABLE public.user_avatars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  avatar_id uuid NOT NULL REFERENCES public.avatars(id) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, avatar_id)
);
ALTER TABLE public.user_avatars ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own avatars" ON public.user_avatars FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own avatars" ON public.user_avatars FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
