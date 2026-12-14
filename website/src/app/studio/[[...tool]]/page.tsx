"use client";

import { NextStudio } from "next-sanity/studio";
import config from "../../../../sanity.config";

const hasProject =
  Boolean(process.env.NEXT_PUBLIC_SANITY_PROJECT_ID) &&
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID !== "placeholder";

export default function StudioPage() {
  if (!hasProject) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
        <div className="max-w-lg admin-panel rounded-lg p-8">
          <p className="text-[10px] tracking-[0.3em] uppercase text-[#1e90ff]">Sanity Studio</p>
          <h1 className="font-display text-3xl uppercase mt-2">Connect Sanity</h1>
          <p className="text-sm text-[#969696] mt-3 leading-relaxed">
            Set <code className="text-[#1e90ff]">NEXT_PUBLIC_SANITY_PROJECT_ID</code> and{" "}
            <code className="text-[#1e90ff]">NEXT_PUBLIC_SANITY_DATASET</code> in your environment,
            then reload. Until then the public site and custom{" "}
            <a href="/admin" className="text-[#1e90ff]">
              /admin
            </a>{" "}
            dashboard use in-repo content.
          </p>
        </div>
      </div>
    );
  }

  return <NextStudio config={config} />;
}
