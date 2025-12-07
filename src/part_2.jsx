import React, { useState, useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { Search, Filter, X, ChevronRight } from 'lucide-react';
import drugData from './second_vis.json'; 

export default function ConnectedScatterplot() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const containerRef = useRef(null);
  
  const [hoveredDrug, setHoveredDrug] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedManufacturer, setSelectedManufacturer] = useState("");

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      const totalHeight = rect.height - windowHeight;
      const currentPos = -rect.top; 
      let progress = currentPos / totalHeight;
      if (progress < 0) progress = 0;
      if (progress > 1) progress = 1;
      setScrollProgress(progress);
    };
    window.addEventListener('scroll', handleScroll);
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const width = 600;
  const height = 500;
  const margin = { top: 40, right: 40, bottom: 60, left: 80 };

  const allPoints = drugData.flatMap(d => d.points);
  const xScale = d3.scaleLog()
    .domain(d3.extent(allPoints, d => d.volume))
    .range([margin.left, width - margin.right]);

  const yScale = d3.scaleLog()
    .domain(d3.extent(allPoints, d => d.price))
    .range([height - margin.bottom, margin.top]);

  const lineGenerator = d3.line()
    .x(d => xScale(d.volume))
    .y(d => yScale(d.price))
    .curve(d3.curveCatmullRom); 

  const getLineStyle = (drug) => {
    const isExplorerMode = scrollProgress > 0.7;
    const isHovered = hoveredDrug && hoveredDrug.id === drug.id;

    const lastIdx = drug.points.length - 1;
    const startPrice = drug.points[0].price;
    const endPrice = drug.points[lastIdx].price;
    const startVol = drug.points[0].volume;
    const endVol = drug.points[lastIdx].volume;
    
    const INFLATION_BUFFER = 1.10; 
    const isAnomaly = (endPrice > startPrice * INFLATION_BUFFER) && (endVol > startVol);

    let opacity = 0.1; 
    let color = "#cbd5e1"; 
    let strokeWidth = 1.5;

    if (isExplorerMode) {
        const hasSearch = searchTerm !== "";
        const hasFilter = selectedManufacturer !== "";

        if (!hasSearch && !hasFilter) {
            opacity = isAnomaly ? 0.6 : 0.15;
            color = isAnomaly ? "#475569" : "#cbd5e1";
        } else {
            const matchSearch = hasSearch && drug.name.toLowerCase().includes(searchTerm.toLowerCase());
            const matchManu = hasFilter && drug.manufacturer === selectedManufacturer;
            const isMatch = (hasSearch && matchSearch) || (hasFilter && matchManu);

            if (isMatch) {
                opacity = 1;
                color = "#2563eb"; 
                strokeWidth = 2;
            } else {
                opacity = 0.05; 
            }
        }
    } else {
        if (scrollProgress < 0.35) {
             opacity = 0.2;
        } else {
             if (isAnomaly) {
                 opacity = 1;
                 color = "#dc2626"; 
                 strokeWidth = 2;
             } else {
                 opacity = 0.1;
             }
        }
    }

    if (isHovered) {
        opacity = 1;
        color = "#dc2626"; 
        strokeWidth = 3;
    }

    return { opacity, color, strokeWidth };
  };

  const uniqueManufacturers = [...new Set(drugData.map(d => d.manufacturer))].sort();
  const serifFont = { fontFamily: "'Libre Baskerville', serif" };

  const formatVol = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
    if (num >= 1000) return (num / 1000).toFixed(0) + "k";
    return num.toFixed(0);
  };

  const calculateGrowth = (start, end) => {
    const growth = ((end / start) - 1) * 100;
    const sign = growth > 0 ? "+" : "";
    return `${sign}${growth.toFixed(0)}%`;
  };

  return (
    <div className="relative flex flex-row h-[350vh] bg-white text-slate-900" ref={containerRef} style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}>
      
      <div className="w-1/3 z-10 relative pointer-events-none">
        <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress < 0.3 ? 'opacity-100' : 'opacity-10'}`}>
          <div className="bg-white p-8 rounded-lg shadow-sm">
            <h2 className="text-3xl font-bold mb-4" style={serifFont}>Volume v.s. Price</h2>
            <p className="text-lg text-slate-600 leading-relaxed">In a functioning market, volume and price have an inverse relationship. As demand scales, efficiency should drive prices down.</p>
          </div>
        </div>
        <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress > 0.3 && scrollProgress < 0.7 ? 'opacity-100' : 'opacity-10'}`}>
          <div className="bg-white p-8 rounded-lg shadow-sm">
            <h2 className="text-3xl font-bold mb-4" style={serifFont}>The Anomalies</h2>
            <p className="text-lg text-slate-600 leading-relaxed">
              But pharmaceutical pricing defies physics. The red lines highlight drugs where volume and prices increased significantly, outpacing typical efficiency gains.
            </p>
          </div>
        </div>
         <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress > 0.7 ? 'opacity-100' : 'opacity-10'}`}>
          <div className="bg-white p-6 rounded-lg pointer-events-auto w-full">
            <div className="flex items-center gap-2 mb-4 text-emerald-600 uppercase tracking-widest text-xs font-bold"><Search size={14} /> Explore On Your Own</div>
            <h2 className="text-2xl font-bold mb-2" style={serifFont}>Find a Drug</h2>
            <div className="relative mb-4">
                <input type="text" placeholder="e.g. Ozempic, Humira..." className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                {searchTerm && (<button onClick={() => setSearchTerm("")} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"><X size={18} /></button>)}
            </div>
            <div className="mb-6">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Filter by Manufacturer</label>
                <div className="relative">
                    <select className="w-full pl-3 pr-10 py-2 border border-slate-300 rounded-md appearance-none focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white" value={selectedManufacturer} onChange={(e) => setSelectedManufacturer(e.target.value)}>
                        <option value="">All Manufacturers</option>
                        {uniqueManufacturers.map(m => (<option key={m} value={m}>{m}</option>))}
                    </select>
                    <Filter className="absolute right-3 top-2.5 text-slate-400 pointer-events-none" size={16} />
                </div>
            </div>
            {(searchTerm || selectedManufacturer) && (<button onClick={() => {setSearchTerm(""); setSelectedManufacturer("");}} className="w-full py-2 text-sm text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors">Clear Filters</button>)}
          </div>
        </div>
      </div>

      <div className="w-2/3 h-screen sticky top-0 flex items-center justify-center">
        <div className="relative bg-white p-6 rounded-xl" onClick={() => setHoveredDrug(null)}>
            {hoveredDrug && (
                <div className="absolute top-6 left-20 bg-slate-900 text-white p-4 rounded-lg shadow-xl pointer-events-none z-30 min-w-[240px]">
                    <h3 className="font-bold text-lg font-serif mb-1">{hoveredDrug.name}</h3>
                    <p className="text-xs text-slate-400 uppercase tracking-wider mb-3 border-b border-slate-700 pb-2">{hoveredDrug.manufacturer}</p>
                    {(() => {
                        const startPt = hoveredDrug.points[0];
                        const endPt = hoveredDrug.points[hoveredDrug.points.length - 1];
                        const startYear = startPt.year.toString().slice(2);
                        return (
                            <>
                                <div className="grid grid-cols-3 gap-y-1 text-xs mb-3 items-baseline">
                                    <span className="text-slate-400 col-span-1">Price:</span>
                                    <span className="text-right font-mono col-span-1">${startPt.price.toFixed(2)}</span>
                                    <span className="text-right font-mono col-span-1 text-slate-500">('{startYear})</span>
                                    <span className="col-span-1"></span>
                                    <span className="text-right font-mono col-span-1 text-white font-bold">${endPt.price.toFixed(2)}</span>
                                    <span className={`text-right font-mono col-span-1 font-bold ${endPt.price > startPt.price ? 'text-red-400' : 'text-emerald-400'}`}>{calculateGrowth(startPt.price, endPt.price)}</span>
                                </div>
                                <div className="grid grid-cols-3 gap-y-1 text-xs items-baseline border-t border-slate-700 pt-2">
                                    <span className="text-slate-400 col-span-1">Volume:</span>
                                    <span className="text-right font-mono col-span-1">{formatVol(startPt.volume)}</span>
                                    <span className="text-right font-mono col-span-1 text-slate-500">('{startYear})</span>
                                    <span className="col-span-1"></span>
                                    <span className="text-right font-mono col-span-1 text-white font-bold">{formatVol(endPt.volume)}</span>
                                    <span className={`text-right font-mono col-span-1 font-bold ${endPt.volume > startPt.volume ? 'text-emerald-400' : 'text-red-400'}`}>{calculateGrowth(startPt.volume, endPt.volume)}</span>
                                </div>
                            </>
                        );
                    })()}
                </div>
            )}

            <svg width={width} height={height} className="overflow-visible">
                <defs>
                    <marker id="arrow-grey" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0,0 L0,4 L4,2 z" fill="#cbd5e1" /></marker>
                    <marker id="arrow-red" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0,0 L0,4 L4,2 z" fill="#dc2626" /></marker>
                    <marker id="arrow-blue" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto"><path d="M0,0 L0,4 L4,2 z" fill="#2563eb" /></marker>
                </defs>
                {yScale.ticks(3, "~s").map(t => (
                    <g key={t} transform={`translate(0,${yScale(t)})`}>
                        <line x1={margin.left} x2={width - margin.right} stroke="#f1f5f9" />
                        <text x={margin.left - 10} dy="4" textAnchor="end" className="text-[10px] fill-slate-400 font-mono">${d3.format("~s")(t)}</text>
                    </g>
                ))}
                <text transform="rotate(-90)" x={-height/2} y={20} textAnchor="middle" className="text-[10px] fill-slate-500 font-bold tracking-widest">UNIT PRICE (Log Scale)</text>
                {xScale.ticks(3, "~s").map(t => (
                    <g key={t} transform={`translate(${xScale(t)},0)`}>
                        <line y1={margin.top} y2={height - margin.bottom} stroke="#f1f5f9" />
                        <text y={height - margin.bottom + 15} textAnchor="middle" className="text-[10px] fill-slate-400 font-mono">{d3.format("~s")(t)}</text>
                    </g>
                ))}
                <text x={width/2} y={height - 20} textAnchor="middle" className="text-[10px] fill-slate-500 font-bold tracking-widest">DOSAGE VOLUME (Log Scale)</text>

                {drugData.map((drug, i) => {
                    const style = getLineStyle(drug);
                    const isHovered = hoveredDrug && hoveredDrug.id === drug.id;
                    if (style.opacity < 0.05) return null;
                    if (isHovered) return null;
                    return (
                        <path 
                            key={i}
                            d={lineGenerator(drug.points)}
                            fill="none"
                            stroke={style.color}
                            strokeWidth={style.strokeWidth}
                            opacity={style.opacity}
                            markerEnd={style.color === "#dc2626" ? "url(#arrow-red)" : (style.color === "#2563eb" ? "url(#arrow-blue)" : "url(#arrow-grey)")}
                            className="transition-all duration-500 ease-in-out cursor-pointer hover:opacity-100"
                            onMouseEnter={() => setHoveredDrug(drug)}
                            onMouseLeave={() => setHoveredDrug(null)}
                            onClick={(e) => e.stopPropagation()}
                        />
                    );
                })}
                 {hoveredDrug && (
                     <path 
                        d={lineGenerator(hoveredDrug.points)}
                        fill="none"
                        stroke="#dc2626"
                        strokeWidth={3}
                        markerEnd="url(#arrow-red)"
                        pointerEvents="none"
                     />
                 )}
            </svg>
        </div>
      </div>
    </div>
  );
}