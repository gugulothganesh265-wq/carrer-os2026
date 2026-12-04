import { useState, type FormEvent } from 'react';
import { Check, Loader2, Plus, Trash2, User } from 'lucide-react';
import type { SkillEntry, StudentWorkspace, UserProfile } from '../types';

interface ProfileViewProps {
  workspace: StudentWorkspace;
  onSaveProfile: (payload: Partial<UserProfile>) => Promise<void>;
}

export function ProfileView({ workspace, onSaveProfile }: ProfileViewProps) {
  const { profile } = workspace;

  const [name, setName] = useState(profile.name);
  const [university, setUniversity] = useState(profile.university);
  const [major, setMajor] = useState(profile.major);
  const [graduationYear, setGraduationYear] = useState(profile.graduationYear);
  const [careerGoal, setCareerGoal] = useState(profile.careerGoal);
  const [experienceLevel, setExperienceLevel] = useState(profile.experienceLevel);
  const [bio, setBio] = useState(profile.bio);
  const [skills, setSkills] = useState<SkillEntry[]>(profile.skills);

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillLevel, setNewSkillLevel] = useState('65');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSkill = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    setSkills((prev) => [
      ...prev,
      { name: trimmed, level: Math.min(100, Math.max(0, Number(newSkillLevel) || 60)), category: 'Custom' },
    ]);
    setNewSkillName('');
  };

  const handleSkillLevelChange = (index: number, level: number) => {
    setSkills((prev) => prev.map((s, idx) => (idx === index ? { ...s, level } : s)));
  };

  const handleRemoveSkill = (index: number) => {
    setSkills((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    if (name.trim().length < 2 || careerGoal.trim().length < 2) {
      setError('Name and career goal are required.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile({
        name: name.trim(),
        university: university.trim(),
        major: major.trim(),
        graduationYear: graduationYear.trim(),
        careerGoal: careerGoal.trim(),
        experienceLevel: experienceLevel.trim(),
        bio: bio.trim(),
        skills,
      });
      setSavedNotice(true);
    } catch (err) {
      setError((err as Error).message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="surface-card-accent rounded-2xl p-6">
        <div className="flex items-center gap-2 text-violet-300 mb-1.5">
          <User className="h-5 w-5" />
          <span className="text-xs font-semibold">Student Profile & Skills</span>
        </div>
        <h2 className="font-display text-2xl font-bold text-white">{profile.name}</h2>
        <p className="text-xs text-slate-300 mt-1">
          {profile.email} · {profile.isDemo ? 'Demo Student Account' : 'Registered Student Account'}
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="surface-card rounded-2xl p-6 space-y-6">
        {error && (
          <div role="alert" className="rounded-xl border border-rose-400/50 bg-rose-950/50 px-4 py-3 text-xs text-rose-100">
            {error}
          </div>
        )}
        {savedNotice && (
          <div role="status" className="rounded-xl border border-emerald-400/50 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-100 flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            Profile saved and Career Readiness Score recalculated.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="prof-goal" className="block text-xs font-medium text-slate-300 mb-1.5">
              Target Career Goal
            </label>
            <input
              id="prof-goal"
              type="text"
              value={careerGoal}
              onChange={(e) => setCareerGoal(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="prof-uni" className="block text-xs font-medium text-slate-300 mb-1.5">
              University
            </label>
            <input
              id="prof-uni"
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label htmlFor="prof-major" className="block text-xs font-medium text-slate-300 mb-1.5">
                Major
              </label>
              <input
                id="prof-major"
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-year" className="block text-xs font-medium text-slate-300 mb-1.5">
                Grad Year
              </label>
              <input
                id="prof-year"
                type="text"
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3 py-2.5 text-sm text-white font-mono tabular-nums focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="prof-exp" className="block text-xs font-medium text-slate-300 mb-1.5">
            Experience Level
          </label>
          <input
            id="prof-exp"
            type="text"
            value={experienceLevel}
            onChange={(e) => setExperienceLevel(e.target.value)}
            className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-300 mb-1.5">
            Career Summary / Bio
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-slate-700/80 bg-[#0A0F1F] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="pt-4 border-t border-slate-800/80">
          <h3 className="font-display text-sm font-semibold text-white mb-3">Self-Rated Skill Matrix</h3>
          <div className="space-y-3 mb-4">
            {skills.map((skill, idx) => (
              <div key={`${skill.name}-${idx}`} className="flex items-center gap-4">
                <span className="w-40 text-xs font-medium text-slate-200 truncate">{skill.name}</span>
                <input
                  aria-label={`${skill.name} proficiency`}
                  type="range"
                  min={10}
                  max={100}
                  value={skill.level}
                  onChange={(e) => handleSkillLevelChange(idx, Number(e.target.value))}
                  className="flex-1 accent-violet-500"
                />
                <span className="w-12 text-right font-mono text-xs text-violet-300 tabular-nums">
                  {skill.level}%
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(idx)}
                  aria-label={`Remove ${skill.name}`}
                  className="text-slate-300 hover:text-rose-300 p-1 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              aria-label="New skill name"
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="Add skill (e.g., Docker)"
              className="flex-1 min-w-[180px] rounded-xl border border-slate-600 bg-[#0A0F1F] px-3.5 py-2 text-xs text-white placeholder:text-slate-400 focus:border-violet-400"
            />
            <input
              aria-label="New Skill Level"
              type="number"
              min={10}
              max={100}
              value={newSkillLevel}
              onChange={(e) => setNewSkillLevel(e.target.value)}
              className="w-20 rounded-xl border border-slate-600 bg-[#0A0F1F] px-3 py-2 text-xs text-white font-mono tabular-nums focus:border-violet-400"
            />
            <button
              type="button"
              onClick={handleAddSkill}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-600 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800/70 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Skill
            </button>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Profile Changes
          </button>
        </div>
      </form>
    </div>
  );
}
