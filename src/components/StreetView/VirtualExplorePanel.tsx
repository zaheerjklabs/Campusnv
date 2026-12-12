import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Binoculars,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MapPin,
  Maximize2,
  Video,
  X,
} from 'lucide-react';
import { UPLOADED_CAMPUS_MEDIA } from '../../data/uploadedAssets';

export const VirtualExplorePanel: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(1); // Start on Main Building Front Exterior
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const currentMedia = UPLOADED_CAMPUS_MEDIA[activeIndex] ?? UPLOADED_CAMPUS_MEDIA[0];
  const satelliteRef = UPLOADED_CAMPUS_MEDIA[0];

  const handlePrev = () => {
    setActiveIndex((prev) =>
      prev === 0 ? UPLOADED_CAMPUS_MEDIA.length - 1 : prev - 1
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) =>
      prev === UPLOADED_CAMPUS_MEDIA.length - 1 ? 0 : prev + 1
    );
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
      {/* Dark Navy Header Bar matching reference image */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-4 py-2.5 text-white">
        <div className="flex items-center gap-2">
          <Binoculars className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-bold tracking-tight">
            Virtual Campus Exploration
          </h2>
        </div>
        <Link
          to="/explore"
          className="text-xs font-medium text-sky-200 transition hover:text-white"
        >
          Explore with Real Photos &amp; 360° Views →
        </Link>
      </div>

      {/* Split Panel: Mini Satellite Overview + Interactive Real Photo Viewer */}
      <div className="grid gap-3 p-3 md:grid-cols-12">
        {/* Left: Mini Satellite Overview + Video Walkthrough Status */}
        <div className="flex flex-col gap-2.5 md:col-span-5">
          <div className="relative h-44 overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
            <img
              src={satelliteRef.src}
              alt="Shetty Institute of Technology satellite reference"
              className="h-full w-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] text-white">
              <span className="font-semibold">Kusnur Campus Overview</span>
              <span className="rounded bg-campus-blue/90 px-1.5 py-0.5 text-[10px] font-medium">
                Satellite View
              </span>
            </div>
          </div>

          <Link
            to="/admin"
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2 transition hover:border-campus-blue hover:bg-blue-50/40"
          >
            <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-900">
              <img
                src="/assets/campus/courtyard-overview.webp"
                alt="Campus walkthrough preview"
                className="h-full w-full object-cover opacity-80"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-campus-blue shadow">
                  <Video className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-slate-900">
                Campus Walkthrough Video
              </div>
              <div className="text-[11px] text-slate-500">
                Upload walking videos in Admin
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>
        </div>

        {/* Right: Street View-Style Real Photo Carousel */}
        <div className="flex flex-col gap-2.5 md:col-span-7">
          <div className="relative h-44 overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
            <img
              src={currentMedia.src}
              alt={currentMedia.title}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/30" />

            {/* Location Badge Top-Left */}
            <div className="absolute left-3 top-2.5 flex items-center gap-1.5 rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
              <MapPin className="h-3.5 w-3.5 text-sky-400" />
              <span>{currentMedia.title}</span>
            </div>

            {/* Counter Top-Right */}
            <div className="absolute right-3 top-2.5 rounded-lg bg-slate-900/75 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur">
              {activeIndex + 1} / {UPLOADED_CAMPUS_MEDIA.length}
            </div>

            {/* Prev / Next Arrows */}
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-slate-900/65 p-1.5 text-white backdrop-blur transition hover:bg-slate-900"
              aria-label="Previous campus photo"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-slate-900/65 p-1.5 text-white backdrop-blur transition hover:bg-slate-900"
              aria-label="Next campus photo"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {/* Step Forward Arrow Bottom-Center */}
            <button
              type="button"
              onClick={handleNext}
              className="absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-white/90 p-1.5 text-slate-900 shadow transition hover:scale-110"
              title="Next scene"
              aria-label="Step to next campus scene"
            >
              <ChevronUp className="h-4 w-4" />
            </button>

            {/* Fullscreen Button Bottom-Right */}
            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              className="absolute bottom-2.5 right-2.5 rounded-lg bg-slate-900/70 p-1.5 text-white backdrop-blur hover:bg-slate-900"
              title="Open fullscreen photo"
              aria-label="Fullscreen campus photo"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-900">
                {currentMedia.description}
              </div>
              <div className="text-[11px] text-slate-500">
                Real uploaded photographs of Shetty Institute of Technology
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Photo Modal */}
      {fullscreenOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setFullscreenOpen(false)}
        >
          <div
            className="relative max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setFullscreenOpen(false)}
              className="absolute right-3 top-3 rounded-full bg-slate-900/75 p-1.5 text-white hover:bg-slate-900"
              aria-label="Close fullscreen view"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={currentMedia.src}
              alt={currentMedia.title}
              className="max-h-[78vh] w-full bg-slate-100 object-contain"
            />
            <div className="flex items-center justify-between p-4">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {currentMedia.title}
                </div>
                <div className="text-xs text-slate-600">{currentMedia.description}</div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Prev
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="rounded-lg bg-campus-blue px-3 py-1.5 text-xs font-medium text-white hover:bg-campus-blueDark"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
