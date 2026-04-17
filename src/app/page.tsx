'use client';

import Dashboard from '@/components/Dashboard';

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center px-4 py-8">
      <div className="flex flex-col items-center gap-2 mb-6">
        <img
          src="/icon_cat_ogp.png"
          alt="猫"
          className="w-16 h-16 object-contain"
        />
        <h1 className="text-2xl font-bold text-neko-light tracking-wide">
          ねこしぇあ
        </h1>
        <p className="text-neko-muted text-xs text-center">
          猫のお世話を家族でリアルタイム共有
        </p>
      </div>
      <Dashboard />
    </main>
  );
}
