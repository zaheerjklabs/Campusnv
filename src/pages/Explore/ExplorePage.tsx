import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Camera, Compass, UploadCloud, Video, X } from 'lucide-react';
import { UPLOADED_CAMPUS_MEDIA } from '../../data/uploadedAssets';
import type { UploadedCampusMedia } from '../../types/campus';

export const ExplorePage: React.FC = () => {
  const [selected, setSelected] = useState<UploadedCampusMedia | null>(null);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Satellite Map
            </Link>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                Virtual Campus Exploration
              </h1>
              <p className="text-xs text-slate-500">
                Shetty Institute of Technology, Kusnur · Real campus photographs &amp;
                prerecorded media
              </p>
            </div>
          </div>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg bg-campus-blue px-3.5 py-2 text-xs font-medium text-white hover:bg-campus-blueDark"
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Upload More Media
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        {/* Uploaded Real Campus Photographs */}
        <section>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Camera className="h-4 w-4 text-campus-blue" />
              Campus Photographs ({UPLOADED_CAMPUS_MEDIA.length})
            </h2>
            <span className="text-xs text-slate-500">
              Click any photo to view full resolution
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {UPLOADED_CAMPUS_MEDIA.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition hover:border-campus-blue hover:shadow-md"
              >
                <div className="h-48 w-full overflow-hidden bg-slate-100">
                  <img
                    src={item.src}
                    alt={item.title}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                    loading="lazy"
                  />
                </div>
                <div className="p-4">
                  <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {item.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Status of 360 Panoramas & Walking Videos */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-campus-blue">
              <Compass className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-sm font-semibold">360° Street View Panoramas</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              No verified 360° equirectangular panoramic scenes have been uploaded yet. Once
              uploaded and linked with camera headings, interactive Pannellum navigation will
              appear here.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-campus-green">
              <Video className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-sm font-semibold">Prerecorded Walking Videos</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              No pathway walking videos have been uploaded yet. Recorded route previews will
              always be clearly labeled as prerecorded exploration (never live GPS footage).
            </p>
          </div>
        </section>
      </main>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="relative max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute right-3 top-3 rounded-full bg-slate-900/70 p-1.5 text-white hover:bg-slate-900"
              aria-label="Close photo preview"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={selected.src}
              alt={selected.title}
              className="max-h-[75vh] w-full bg-slate-100 object-contain"
            />
            <div className="p-4">
              <h3 className="text-sm font-bold text-slate-900">{selected.title}</h3>
              <p className="mt-1 text-xs text-slate-600">{selected.description}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
