import React, { useMemo, useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import shelvesData from "../data/pharmacy_shelves_2019_2023.json";

const SHELF_HEIGHT = 100;
const ROWS = 4;
const ROW_HEIGHT = SHELF_HEIGHT;
const ROW_GAP = 8;
const MAX_BOTTLE_WIDTH = 18;
const BOTTLE_SPACING = 0.5;
const MIN_BOTTLE_WIDTH = 6;

const PharmacyShelf = () => {
  const data = shelvesData;
  const [scrollProgress, setScrollProgress] = useState(0);
  const containerRef = useRef(null);
  const [selectedDrug, setSelectedDrug] = useState(null);
  const [hoveredDrug, setHoveredDrug] = useState(null);
  const previousStageRef = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      const totalHeight = rect.height - windowHeight;
      const currentPos = -rect.top;
      let progress = currentPos / totalHeight;
      if (progress < 0) progress = 0;
      if (progress > 1) progress = 1; // keep it between 0 and 1
      setScrollProgress(progress);
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll(); // init
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // figure out which stage we're in
  let stage = 0;
  if (scrollProgress < 0.25) stage = 0;
  else if (scrollProgress < 0.5) stage = 1;
  else if (scrollProgress < 0.75) stage = 2;
  else stage = 3;

  const previousStage = previousStageRef.current;
  useEffect(() => {
    previousStageRef.current = stage;
  }, [stage]);

  // calc year based on scroll
  const yearProgress = scrollProgress * 1.2;
  let year = 2023;
  if (yearProgress < 0.2) year = 2019;
  else if (yearProgress < 0.4) year = 2020;
  else if (yearProgress < 0.6) year = 2021;
  else if (yearProgress < 0.8) year = 2022;

  const allDrugsForYear = data.shelves[String(year)] || [];

  const activeDrugs = useMemo(() => {
    // dedupe
    const seen = new Set();
    const uniqueDrugs = allDrugsForYear.filter((d) => {
      const key = `${d.id}-${d.year}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    let filtered = uniqueDrugs.filter((d) => {
      const isHero = d.id.includes("HUMIRA") || d.id.includes("TRULICITY");
      const effectiveTier = isHero ? "hero_specialty" : d.tier;

      if (stage === 0) {
        return effectiveTier === "generic";
      }
      if (stage === 1) {
        return effectiveTier === "generic" || effectiveTier === "hero_specialty";
      }
      if (stage === 2) {
        return (
          effectiveTier === "generic" ||
          effectiveTier === "hero_specialty" ||
          effectiveTier === "specialty"
        );
      }
      if (stage === 3) {
        return true;
      }
      return true;
    });

    return filtered;
  }, [allDrugsForYear, stage]);

  const layout = useMemo(() => {
    if (activeDrugs.length === 0) return [];
    
    const totalSpend = activeDrugs.reduce((sum, d) => sum + d.total_spend, 0);
    const drugsPerRow = Math.ceil(activeDrugs.length / ROWS); // how many per row
    const rows = Array(ROWS).fill(null).map(() => []);
    
    activeDrugs.forEach((drug, index) => {
      const rowIndex = Math.floor(index / drugsPerRow);
      if (rowIndex < ROWS) {
        rows[rowIndex].push(drug);
      }
    });
    
    const flatLayout = [];
    rows.forEach((rowDrugs, rowIndex) => {
      if (rowDrugs.length === 0) return;
      
      const rowSpend = rowDrugs.reduce((sum, d) => sum + d.total_spend, 0);
      
      let naturalWidths = rowDrugs.map(drug => {
        const frac = rowSpend > 0 ? drug.total_spend / rowSpend : 0;
        const naturalWidth = frac * 100;
        const isGeneric = drug.tier === "generic";
        return isGeneric ? Math.min(naturalWidth, MAX_BOTTLE_WIDTH) : naturalWidth;
      });
      
      const totalSpacing = (rowDrugs.length - 1) * BOTTLE_SPACING;
      let totalWidth = naturalWidths.reduce((sum, w) => sum + w, 0) + totalSpacing;
      
      if (totalWidth < 50 && rowDrugs.length > 0) {
        naturalWidths = naturalWidths.map((w, idx) => {
          const drug = rowDrugs[idx];
          const isGeneric = drug.tier === "generic";
          return isGeneric ? Math.max(w, MIN_BOTTLE_WIDTH) : w;
        });
        totalWidth = naturalWidths.reduce((sum, w) => sum + w, 0) + totalSpacing;
        
        const availableWidth = 100;
        const extraSpace = availableWidth - totalWidth;
        const spacingBetween = rowDrugs.length > 1 ? extraSpace / (rowDrugs.length - 1) : 0; // idk if this spacing math is right but seems fine?
        
        let x = 0;
        rowDrugs.forEach((drug, drugIndex) => {
          const width = naturalWidths[drugIndex];
          
          flatLayout.push({
            drug,
            x,
            width,
            row: rowIndex,
          });
          
          x += width + BOTTLE_SPACING + spacingBetween;
        });
      } else {
        // gotta scale it down
        const scaleFactor = totalWidth > 100 ? 100 / totalWidth : 1;
        
        let x = 0;
        rowDrugs.forEach((drug, drugIndex) => {
          const width = naturalWidths[drugIndex] * scaleFactor;
          
          flatLayout.push({
            drug,
            x,
            width,
            row: rowIndex,
          });
          
          x += width + (BOTTLE_SPACING * scaleFactor);
        });
      }
    });
    
    return flatLayout;
  }, [activeDrugs]);

  const serifFont = { fontFamily: "'Libre Baskerville', serif" };

  const top5Stats = useMemo(() => {
    if (activeDrugs.length === 0) return null;
    const totalClaims = activeDrugs.reduce((sum, d) => sum + d.total_claims, 0);
    const totalSpend = activeDrugs.reduce((sum, d) => sum + d.total_spend, 0);
    // get top 5
    const top5 = activeDrugs
      .sort((a, b) => b.total_spend - a.total_spend)
      .slice(0, 5);
    const top5Claims = top5.reduce((sum, d) => sum + d.total_claims, 0);
    const top5Spend = top5.reduce((sum, d) => sum + d.total_spend, 0);
    const claimsPercent = totalClaims > 0 ? ((top5Claims / totalClaims) * 100).toFixed(1) : 0;
    const spendPercent = totalSpend > 0 ? ((top5Spend / totalSpend) * 100).toFixed(1) : 0;
    return { claimsPercent, spendPercent };
  }, [activeDrugs]);

  const visibleCategories = useMemo(() => {
    const categories = new Set();
    activeDrugs.forEach(drug => {
      const isHero = drug.id.includes("HUMIRA") || drug.id.includes("TRULICITY");
      if (drug.tier === "generic") categories.add("generic");
      else if (isHero) categories.add("hero");
      else if (drug.tier === "extreme_specialty") categories.add("extreme");
      else if (drug.tier === "specialty") categories.add("specialty");
    });
    return categories;
  }, [activeDrugs]);

  return (
    <div className="bg-white text-black" style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&display=swap');
        
        @keyframes slam-in {
          0% {
            transform: scale(0.3) translateY(-100px);
            opacity: 0;
          }
          60% {
            transform: scale(1.1) translateY(5px);
          }
          80% {
            transform: scale(0.95) translateY(-2px);
          }
          100% {
            transform: scale(1) translateY(0);
            opacity: 1;
          }
        }
      `}</style>
      
      <main ref={containerRef} className="relative flex flex-row h-[400vh] bg-white">
        <div className="w-1/3 z-10 relative pointer-events-none">
          <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress < 0.25 ? 'opacity-100' : 'opacity-20'}`}>
            <div className="bg-white p-6 rounded-lg">
              <h2 className="text-3xl font-bold mb-4" style={serifFont}>
                The Generic Foundation
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed">
                Generic drugs are the foundation of affordable healthcare. After patents expire, these medications offer the same benefits at much lower prices.
              </p>
            </div>
          </div>

          <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress >= 0.25 && scrollProgress < 0.5 ? 'opacity-100' : 'opacity-20'}`}>
            <div className="bg-white p-6 rounded-lg">
              <h2 className="text-3xl font-bold mb-4" style={serifFont}>
                The Heroes Emerge
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed">
                Drugs like Humira and Trulicity are breakthrough treatments, but their high costs strain Medicaid budgets. These expensive branded drugs charge premium prices even though they serve millions of patients.
              </p>
            </div>
          </div>

          <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress >= 0.5 && scrollProgress < 0.75 ? 'opacity-100' : 'opacity-20'}`}>
            <div className="bg-white p-6 rounded-lg">
              <h2 className="text-3xl font-bold mb-4" style={serifFont}>
                The Specialty Wave
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed mb-4">
                Specialty drugs multiply on the shelf. They treat complex conditions and carry high price tags. Treatments that cost thousands per prescription fill the space.
              </p>
              {top5Stats && (
                <p className="text-base text-gray-700 leading-relaxed">
                  Top 5 drugs by spending: <span className="font-semibold">{top5Stats.claimsPercent}%</span> of claims, <span className="font-bold text-red-600">{top5Stats.spendPercent}%</span> of spending.
                </p>
              )}
            </div>
          </div>

          <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress >= 0.75 ? 'opacity-100' : 'opacity-20'}`}>
            <div className="bg-white p-6 rounded-lg">
              <h2 className="text-3xl font-bold mb-4" style={serifFont}>
                Affordable Options Disappear
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed mb-4">
                As extreme specialty drugs take over the shelf, affordable generics shrink to near invisibility. For the price of one Humira claim ($8,927.1), Medicaid could have helped 842 asthma patients breathe: montelukast sodium, a long-term asthma medication, costs $10.6/claim. When drug companies such as AbbVie, maker of Humira, inflate drug prices, real people are affected.
              </p>
              {top5Stats && (
                <p className="text-base text-gray-700 leading-relaxed">
                  Top 5 drugs by spending: <span className="font-semibold">{top5Stats.claimsPercent}%</span> of claims, <span className="font-bold text-red-600">{top5Stats.spendPercent}%</span> of spending.
                </p>
              )}
            </div>
          </div>
        </div>

        <div 
          className="w-2/3 h-screen sticky top-0 flex items-center justify-center"
          onClick={() => setSelectedDrug(null)}
        >
          <div className="w-full max-w-6xl px-8" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4">
              <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-3">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 text-center">
                  Drug Categories (by cost per patient)
                </div>
                <div className="flex flex-wrap justify-center gap-3 text-xs">
                  {visibleCategories.has("generic") && (
                    <div className="flex items-center gap-1.5">
                      <div 
                        style={{
                          width: "16px",
                          height: "16px",
                          backgroundColor: "#e2e8f0",
                          borderRadius: "4px",
                        }}
                      />
                      <span className="text-slate-700">Affordable (&lt;$100/claim)</span>
                    </div>
                  )}
                  {visibleCategories.has("hero") && (
                    <div className="flex items-center gap-1.5">
                      <div 
                        style={{
                          width: "16px",
                          height: "16px",
                          backgroundColor: "#f59e0b",
                          borderRadius: "4px",
                        }}
                      />
                      <span className="text-slate-700">High-Cost ($100-$10k/claim)</span>
                    </div>
                  )}
                  {visibleCategories.has("specialty") && (
                    <div className="flex items-center gap-1.5">
                      <div 
                        style={{
                          width: "16px",
                          height: "16px",
                          backgroundColor: "#ef4444",
                          borderRadius: "4px",
                        }}
                      />
                      <span className="text-slate-700">Very High-Cost ($10k+/claim)</span>
                    </div>
                  )}
                  {visibleCategories.has("extreme") && (
                    <div className="flex items-center gap-1.5">
                      <div 
                        style={{
                          width: "16px",
                          height: "16px",
                          backgroundColor: "#ff4fa8",
                          borderRadius: "4px",
                        }}
                      />
                      <span className="text-slate-700">Ultra-Expensive ($100k+/claim)</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mb-4 text-center">
              <div className="inline-block bg-white px-4 py-2 rounded-lg shadow-sm">
                <span className="text-sm text-gray-500 mr-2">Year:</span>
                <span className="text-2xl font-bold" style={serifFont}>{year}</span>
              </div>
            </div>

      <div
        style={{
          position: "relative",
          width: "100%",
                height: (ROW_HEIGHT + ROW_GAP) * ROWS + 40, // extra height for price tags
                backgroundColor: "#f5f5f5",
                overflow: "visible",
                borderRadius: "4px",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                padding: "4px",
              }}
            >
              {Array(ROWS).fill(null).map((_, rowIndex) => {
                const visualRowIndex = ROWS - 1 - rowIndex; // reverse so row 0 is at bottom
                return (
                  <div
                    key={`row-${rowIndex}`}
                    style={{
                      position: "absolute",
                      width: "100%",
                      height: ROW_HEIGHT,
                      bottom: visualRowIndex * (ROW_HEIGHT + ROW_GAP),
                      borderBottom: "3px solid #333",
                      borderTop: "2px solid #ddd",
                      backgroundColor: "#f9fafb",
                      borderRadius: "2px",
                    }}
                  />
                );
              })}
              
              {layout.map(({ drug, x, width, row }, index) => {
                const isHero = drug.id.includes("HUMIRA") || drug.id.includes("TRULICITY");
                const isGeneric = drug.tier === "generic";
                const isMeteor = drug.tier === "extreme_specialty";
                const pricePerClaim = drug.avg_spend_per_claim;
                const formatPrice = (price) => {
                  if (price >= 1000) {
                    return `$${(price / 1000).toFixed(1)}k`;
                  }
                  return `$${price.toFixed(0)}`;
                };

                const bottleHeight = ROW_HEIGHT - 20;
                const bottleBottom = 4;
                const isSelected = selectedDrug && selectedDrug.id === drug.id && selectedDrug.year === drug.year;
                const isHovered = hoveredDrug && hoveredDrug.id === drug.id && hoveredDrug.year === drug.year;
                const isPickedUp = isSelected || isHovered;
                const isNewCategory = 
                  (isMeteor && stage === 3 && previousStage < 3) ||
                  (isHero && stage === 1 && previousStage < 1) ||
                  (!isGeneric && !isHero && stage === 2 && previousStage < 2);
                const shouldSlam = isMeteor && isNewCategory;
                const pickedUpScale = isPickedUp ? 1.4 : 1;
                const pickedUpY = isPickedUp ? -40 : bottleBottom;
                const pickedUpZ = isPickedUp ? 50 : 1;
                const rowBottom = row * (ROW_HEIGHT + ROW_GAP);

          return (
            <div
                    key={`${drug.id}-${drug.year}-${index}`}
              style={{
                position: "absolute",
                left: `${x}%`,
                width: `${width}%`,
                      height: bottleHeight,
                      bottom: rowBottom + (isPickedUp ? pickedUpY : 0),
                      transition: shouldSlam 
                        ? "all 600ms cubic-bezier(0.68, -0.55, 0.265, 1.55)" 
                        : isNewCategory
                        ? "all 500ms cubic-bezier(0.68, -0.55, 0.265, 1.55)"
                        : "all 400ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                      animation: shouldSlam ? "slam-in 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55)" : isNewCategory ? "slam-in 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)" : "none",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      cursor: "pointer",
                      transform: `scale(${pickedUpScale}) translateY(${isPickedUp ? -40 : 0}px)`,
                      transformOrigin: "bottom center",
                      zIndex: pickedUpZ,
                    }}
                    onMouseEnter={() => setHoveredDrug(drug)}
                    onMouseLeave={() => setHoveredDrug(null)}
                    onClick={() => setSelectedDrug(isSelected ? null : drug)}
                  >
                    <div
                      style={{
                        width: "85%",
                        height: "100%",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          width: "110%",
                          height: "18%",
                          backgroundColor: isGeneric
                            ? "#94a3b8"
                            : isHero
                            ? "#d97706"  // darker orange for hero cap
                            : isMeteor
                            ? "#c026d3"
                            : "#dc2626",  // red for regular specialty cap
                          borderRadius: "50% 50% 20% 20%",
                          boxShadow: "0 2px 4px rgba(0,0,0,0.2), inset 0 -2px 4px rgba(0,0,0,0.1)",
                          position: "relative",
                          zIndex: 2,
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            width: "40%",
                            height: "50%",
                            backgroundColor: "rgba(0,0,0,0.2)",
                            borderRadius: "50%",
                            boxShadow: "inset 0 2px 4px rgba(0,0,0,0.3)",
                          }}
                        />
                      </div>

                      <div
                        style={{
                          width: "100%",
                          height: "82%",
                backgroundColor: isGeneric
                            ? "#e2e8f0"
                            : isHero
                            ? "#f59e0b"  // orange/amber for hero drugs
                  : isMeteor
                  ? "#ff4fa8"
                            : "#ef4444",  // red for regular specialty
                          border: "none",
                          borderRadius: "12px 12px 8px 8px",
                          boxShadow: isPickedUp
                            ? "0 15px 40px rgba(0,0,0,0.4), 0 0 30px rgba(0,0,0,0.2), inset -2px 0 4px rgba(0,0,0,0.1), inset 2px 0 4px rgba(255,255,255,0.2)"
                            : isMeteor
                            ? "0 6px 15px rgba(0,0,0,0.3), inset -2px 0 4px rgba(0,0,0,0.1), inset 2px 0 4px rgba(255,255,255,0.2)"
                            : isHero || isMeteor 
                            ? "0 6px 12px rgba(0,0,0,0.3), inset -2px 0 4px rgba(0,0,0,0.1), inset 2px 0 4px rgba(255,255,255,0.2)" 
                            : "0 2px 6px rgba(0,0,0,0.15), inset -1px 0 2px rgba(0,0,0,0.1), inset 1px 0 2px rgba(255,255,255,0.2)",
                          display: "flex",
                          flexDirection: "column",
                          overflow: "hidden",
                          position: "relative",
                          marginTop: "-2px", // overlap with cap slightly
                        }}
                      >

                        <div
                          style={{
                            flex: 1,
                display: "flex",
                            flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                            padding: "6px 8px",
                            backgroundColor: "rgba(255,255,255,0.4)",
                            margin: "4px",
                            borderRadius: "4px",
                            border: "1px solid rgba(255,255,255,0.5)",
                          }}
                        >
                          <div
                            style={{
                              fontSize: width > 3 ? "0.65rem" : width > 1.5 ? "0.55rem" : "0.45rem",
                              fontWeight: isHero || isMeteor ? "700" : "600",
                              color: "#1f2937",
                              textAlign: "center",
                              lineHeight: "1.2",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: width > 2 ? "normal" : "nowrap",
                              maxHeight: "100%",
                              display: "-webkit-box",
                              WebkitLineClamp: width > 2 ? 2 : 1,
                              WebkitBoxOrient: "vertical",
                            }}
                          >
                            {drug.brand_name}
                          </div>
                          {width > 2 && (
                            <div
                              style={{
                                fontSize: "0.4rem",
                                color: "#475569",
                                marginTop: "2px",
                                textAlign: "center",
                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {drug.generic_name.length > 20 
                                ? drug.generic_name.substring(0, 20) + "..." 
                                : drug.generic_name}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    
            </div>
          );
        })}
      </div>



            {selectedDrug && (
              <div 
                className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-slate-900 text-white p-6 rounded-xl shadow-2xl pointer-events-auto z-50 min-w-[320px] max-w-[400px]"
                style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-2xl font-bold mb-1" style={serifFont}>
                      {selectedDrug.brand_name}
                    </h3>
                    <p className="text-sm text-slate-400 uppercase tracking-wider">
                      {selectedDrug.generic_name}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedDrug(null)}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="grid grid-cols-2 gap-2 pb-3 border-b border-slate-700">
                    <div>
                      <span className="text-slate-400">Year:</span>
                      <p className="font-bold text-white">{selectedDrug.year}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Tier:</span>
                      <p className="font-bold text-white capitalize">{selectedDrug.tier.replace('_', ' ')}</p>
                    </div>
                  </div>

                  <div className="pb-3 border-b border-slate-700">
                    <span className="text-slate-400 block mb-1">Price per Claim:</span>
                    <p className="text-2xl font-bold text-white">
                      ${selectedDrug.avg_spend_per_claim.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400 block mb-1">Total Claims:</span>
                      <p className="font-bold text-white">
                        {selectedDrug.total_claims.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-1">Total Spending:</span>
                      <p className="font-bold text-white">
                        ${(selectedDrug.total_spend / 1000000).toFixed(2)}M
                      </p>
                    </div>
                  </div>
                  
                  {(() => {
                    const allDrugsForYear = data.shelves[String(year)] || [];
                    const totalClaimsThisYear = allDrugsForYear.reduce((sum, d) => sum + d.total_claims, 0);
                    const claimsPercent = totalClaimsThisYear > 0 
                      ? ((selectedDrug.total_claims / totalClaimsThisYear) * 100).toFixed(2)
                      : 0;
                    const totalSpendThisYear = allDrugsForYear.reduce((sum, d) => sum + d.total_spend, 0);
                    const spendPercent = totalSpendThisYear > 0
                      ? ((selectedDrug.total_spend / totalSpendThisYear) * 100).toFixed(1)
                      : 0;
                    
                    return (
                      <div className="pt-3 border-t border-slate-700">
                        <div className="text-xs text-slate-300 space-y-1">
                          <div className="flex justify-between">
                            <span>% of all claims:</span>
                            <span className="font-bold text-white">{claimsPercent}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span>% of all spending:</span>
                            <span className="font-bold text-red-400">{spendPercent}%</span>
                          </div>
                          {parseFloat(spendPercent) > parseFloat(claimsPercent) * 2 && (
                            <p className="text-slate-400 italic mt-2 text-[10px]">
                              This drug takes up {parseFloat(spendPercent) / parseFloat(claimsPercent) > 0 ? (parseFloat(spendPercent) / parseFloat(claimsPercent)).toFixed(1) : 'many'}x more spending than its share of patients.
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {selectedDrug.story_blurb && (
                    <div className="pt-3 border-t border-slate-700">
                      <p className="text-slate-300 italic text-xs leading-relaxed">
                        {selectedDrug.story_blurb}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default PharmacyShelf;
