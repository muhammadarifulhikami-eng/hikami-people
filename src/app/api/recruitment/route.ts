import { NextRequest, NextResponse } from 'next/server';
import { getDemoDb } from '@/lib/demoStore';
import { ApplicantStage } from '@/types/hikami';

export async function GET(req: NextRequest) {
  const db = getDemoDb();
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get('q') || '').trim().toLowerCase();

  const activeOutlets = db.outlets.filter((o) => o.is_active);

  if (query) {
    const matched = db.applicants.filter(
      (a) =>
        (a.tracking_code || '').toLowerCase() === query ||
        a.email.toLowerCase() === query ||
        a.phone.toLowerCase() === query
    );
    return NextResponse.json({
      jobs: db.jobPostings,
      applicants: matched,
      outlets: activeOutlets,
    });
  }

  return NextResponse.json({
    jobs: db.jobPostings,
    applicants: db.applicants,
    outlets: activeOutlets,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;
    const db = getDemoDb();
    const now = new Date().toISOString();

    if (action === 'CREATE_JOB') {
      const {
        title,
        department,
        outletId,
        employmentType = 'FULL_TIME',
        workMode = 'ONSITE',
        jobdesk,
        requirements,
        salaryMin,
        salaryMax,
        showSalary = false,
      } = body;

      if (!title || !jobdesk) {
        return NextResponse.json(
          { error: 'Nama pekerjaan dan jobdesk wajib diisi.' },
          { status: 400 }
        );
      }

      const outlet = db.outlets.find((o) => o.id === outletId) || db.outlets[0];
      const baseSlug = String(title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const slug = db.jobPostings.some((j) => j.slug === baseSlug)
        ? `${baseSlug}-${String(Date.now()).slice(-3)}`
        : baseSlug;

      const newJob = {
        id: `job-${Date.now()}`,
        company_id: outlet.company_id,
        slug,
        title: String(title).trim(),
        department: String(department || 'Operasional').trim(),
        outlet_id: outlet.id,
        outlet_name: outlet.name,
        employment_type: employmentType,
        work_mode: workMode,
        jobdesk: String(jobdesk).trim(),
        requirements: String(requirements || '-').trim(),
        salary_min: salaryMin ? Number(salaryMin) : null,
        salary_max: salaryMax ? Number(salaryMax) : null,
        show_salary: Boolean(showSalary),
        status: 'OPEN' as const,
        created_at: now,
      };

      db.jobPostings.unshift(newJob);
      return NextResponse.json({ success: true, job: newJob });
    }

    if (action === 'TOGGLE_JOB_STATUS') {
      const { jobId } = body;
      const job = db.jobPostings.find((j) => j.id === jobId);
      if (!job) return NextResponse.json({ error: 'Lowongan tidak ditemukan.' }, { status: 404 });
      job.status = job.status === 'OPEN' ? 'CLOSED' : 'OPEN';
      return NextResponse.json({ success: true, job });
    }

    if (action === 'APPLY_JOB') {
      const { jobId, fullName, email, phone, cvFilename, portfolioUrl, coverLetter, age, experienceYears, distanceKm } = body;
      const job = db.jobPostings.find((j) => j.id === jobId);
      if (!job) return NextResponse.json({ error: 'Lowongan tidak ditemukan.' }, { status: 404 });
      if (!fullName || !email || !phone) {
        return NextResponse.json({ error: 'Nama lengkap, email, dan No. HP/WA wajib diisi.' }, { status: 400 });
      }

      const trackingCode = `APL-2026-${String(db.applicants.length + 1).padStart(3, '0')}`;
      const exp = experienceYears ? Number(experienceYears) : 1;
      const applicant = {
        id: `app-${Date.now()}`,
        tracking_code: trackingCode,
        job_id: job.id,
        full_name: String(fullName).trim(),
        position_applied: job.title,
        target_outlet_id: job.outlet_id,
        email: String(email).trim(),
        phone: String(phone).trim(),
        stage: 'APPLIED' as ApplicantStage,
        cv_filename: cvFilename || `CV_${String(fullName).replace(/\s+/g, '_')}.pdf`,
        portfolio_url: portfolioUrl || '',
        cover_letter: coverLetter || '',
        hr_notes: 'Lamaran Anda telah diterima dan masuk antrean review Tim HR.',
        interview_schedule: '',
        applied_at: now,
        age: age ? Number(age) : 24,
        experience_years: exp,
        distance_km: distanceKm ? Number(distanceKm) : 4.0,
        work_consistency_score: Math.min(95, 72 + Math.round(exp * 6)),
        last_tenure_months: Math.max(6, Math.round(exp * 10)),
        skills: [],
        cv_profile: {
          summary: coverLetter || `Kandidat untuk posisi ${job.title} dengan pengalaman ${exp} tahun.`,
          education: 'Pendidikan Terakhir Terlampir di CV',
          address: `Jakarta Selatan (~${distanceKm || 4} km dari ${job.outlet_name})`,
          work_history: [
            {
              company: 'Pengalaman Kerja Sebelumnya',
              role: job.title,
              period: `${exp} Tahun`,
              highlights: coverLetter || 'Melaksanakan tugas operasional dan target kerja tim.',
            },
          ],
          certifications: [],
        },
      };

      db.applicants.unshift(applicant);
      return NextResponse.json({ success: true, applicant });
    }

    if (action === 'BATCH_SHORTLIST') {
      const { applicantIds = [], stage = 'TEST' } = body;
      let updated = 0;
      (applicantIds as string[]).forEach((id) => {
        const app = db.applicants.find((a) => a.id === id);
        if (app && app.stage !== 'HIRED' && app.stage !== 'REJECTED') {
          app.stage = stage;
          app.hr_notes = `Lolos AI Screening HR — dilanjutkan ke tahap ${stage}.`;
          updated++;
        }
      });
      return NextResponse.json({ success: true, updated });
    }

    if (action === 'UPDATE_APPLICANT') {
      const { id, stage, hrNotes, rejectionReason, interviewSchedule, interviewDate, interviewTime, interviewerName } = body;
      const app = db.applicants.find((a) => a.id === id);
      if (!app) return NextResponse.json({ error: 'Pelamar tidak ditemukan.' }, { status: 404 });

      if (stage === 'REJECTED') {
        const reasonText = String(rejectionReason || hrNotes || '').trim();
        if (reasonText.length < 5) {
          return NextResponse.json(
            { error: 'Alasan penolakan wajib diisi minimal 5 karakter untuk arsip HR.' },
            { status: 400 }
          );
        }
        app.hr_notes = reasonText;
      }

      if (stage === 'INTERVIEW_HR' || stage === 'INTERVIEW_USER' || stage === 'TEST') {
        const finalDate = interviewDate ?? app.interview_date;
        const finalTime = interviewTime ?? app.interview_time;
        if (!finalDate || !finalTime) {
          return NextResponse.json(
            { error: 'Tanggal dan jam jadwal wajib diisi untuk tahap Interview / Test.' },
            { status: 400 }
          );
        }
      }

      const prevStage = app.stage;
      if (stage) app.stage = stage;
      if (hrNotes !== undefined && stage !== 'REJECTED') app.hr_notes = hrNotes;
      if (interviewDate !== undefined) app.interview_date = interviewDate;
      if (interviewTime !== undefined) app.interview_time = interviewTime;
      if (interviewerName !== undefined) app.interviewer_name = interviewerName;
      if ((interviewDate || app.interview_date) && (interviewTime || app.interview_time)) {
        const dt = interviewDate ?? app.interview_date;
        const tm = interviewTime ?? app.interview_time;
        const pic = interviewerName ?? app.interviewer_name;
        app.interview_schedule = `${dt} ${tm} WIB${pic ? ` — ${pic}` : ''}`;
      } else if (interviewSchedule !== undefined) {
        app.interview_schedule = interviewSchedule;
      }

      db.auditLogs.unshift({
        id: `aud-rec-${Date.now()}`,
        company_id: 'comp-inara-001',
        actor_name: 'HR Recruitment',
        event_type: 'RECRUITMENT_STAGE_UPDATED',
        severity: 'INFO',
        description: `${app.full_name} (${app.tracking_code || app.id}): ${prevStage} → ${app.stage}${app.interview_schedule ? ` | Jadwal: ${app.interview_schedule}` : ''}`,
        created_at: now,
      });

      if (stage === 'HIRED' && prevStage !== 'HIRED') {
        const nextNum = 101 + db.employees.filter((e) => e.role === 'EMPLOYEE').length;
        db.employees.push({
          id: `emp-${nextNum}`,
          company_id: 'comp-inara-001',
          outlet_id: app.target_outlet_id,
          employee_code: `EMP-${nextNum}`,
          full_name: app.full_name,
          email: app.email,
          phone: app.phone,
          role: 'EMPLOYEE',
          position_title: app.position_applied,
          account_status: 'ACTIVE',
          bound_device_id: null,
          pdp_consent_accepted: true,
          face_enrolled: false,
          annual_leave_quota: 12,
          annual_leave_used: 0,
          base_salary: 5500000,
          allowance_fixed: 1000000,
          meal_transport_daily: 50000,
          ptkp_status: 'TK/0',
          contract_type: 'PKWT',
          contract_end_date: '2027-12-31',
          pin_hash: '123456',
          is_active: true,
        });
      }

      return NextResponse.json({ success: true, applicant: app });
    }

    return NextResponse.json({ error: 'Aksi rekrutmen tidak valid.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Gagal memproses permintaan rekrutmen.' }, { status: 500 });
  }
}
