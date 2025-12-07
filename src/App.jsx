import React from 'react';
import Part1 from './part_1';
import Part2 from './part_2';
import PharmacyShelf from './components/PharmacyShelf';

export default function App() {
  return (
    <div className="bg-white text-slate-900 font-sans">
      
      <section className="relative z-20">
        <Part1 />
      </section>
      <section className="relative z-10 border-t-8 border-white">
        <Part2 />
      </section>
      <section className="relative z-10 border-t-8 border-white p-8">
        <PharmacyShelf />
      </section>
      <footer className="h-[50vh] flex flex-col items-center justify-center bg-slate-900 text-white px-6">
        <div className="max-w-2xl text-center">
          <h2 className="text-3xl font-bold mb-6" style={{ fontFamily: "'Libre Baskerville', serif" }}>
            Methodology
          </h2>
          <p className="text-slate-400 leading-relaxed mb-4">
            Data sourced from the CMS Drug Spending Dashboard (2019-2023). 
          </p>
          <p className="text-slate-500 text-sm">
            By Julia Luyten and Ingrid Nordberg
          </p>
          <p className="text-slate-500 text-sm">
            Disclaimer: AI tools were used as an aid to our data visualization process.
          </p>
        </div>
      </footer>

    </div>
  );
}