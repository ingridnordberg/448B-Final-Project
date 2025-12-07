import React, { useState, useEffect, useRef } from 'react';
import { ArrowDown, Pill as PillIcon } from 'lucide-react';
import * as d3 from 'd3'; 
import rawData from './humira_decoupling_data.json'; 

const brandedData = rawData.filter(d => d.drug === 'HUMIRA (BRANDED)');
const biosimilarData = rawData.filter(d => d.drug === 'BIOSIMILAR');

export default function Part1() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const containerRef = useRef(null);
  const svgRef = useRef(null); 
  const pillRef = useRef(null);
  
  const [pillYPosition, setPillYPosition] = useState(null);
  const [userGuessY, setUserGuessY] = useState(null);
  const [guessSubmitted, setGuessSubmitted] = useState(false);
  
  const examples = [
    'mental health',
    'primary care',
    'preventive medicine',
    'dental care',
    'vision care',
    'home health services',
    'long-term care',
    "children's health",
    "women's health",
    'substance abuse treatment',
    'disability services',
    'transportation services'
  ];
  
  const [revealProgress, setRevealProgress] = useState(
    examples.reduce((acc, _, idx) => ({ ...acc, [idx]: 0 }), {})
  );

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      
      const totalHeight = rect.height - windowHeight; 
      const currentPos = -rect.top;
      
      let progress = totalHeight > 0 ? currentPos / totalHeight : 0;
      if (progress < 0) progress = 0;
      if (progress > 1) progress = 1; // clamp it
      
      setScrollProgress(progress);
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll(); 
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const allYears = [2019, 2020, 2021, 2022, 2023];
  const maxPrice = d3.max(brandedData, d => parseFloat(d.price));
  const minPrice = 0;

  const leftMargin = 22;
  const rightMargin = 5;

  const xScale = d3.scaleLinear()
    .domain(d3.extent(allYears))
    .range([leftMargin, 100 - rightMargin]);

  const yScalePrice = d3.scaleLinear()
    .domain([minPrice, maxPrice * 1.1])
    .range([100, 0]); 

  const biosimilarPriceOpacity = scrollProgress > 0.4 ? 1 : 0;
  const showInteraction = scrollProgress > 0.7;

  // get 2023 prices
  const branded2023Price = parseFloat(brandedData.find(d => d.Year === 2023)?.price);
  const biosimilar2023Price = parseFloat(biosimilarData.find(d => d.Year === 2023)?.price);

  const startY = guessSubmitted && userGuessY !== null ? userGuessY : yScalePrice(branded2023Price);
  const endY = yScalePrice(biosimilar2023Price);
  const xPos = xScale(2023);

  useEffect(() => {
    if (!showInteraction || !pillRef.current) return;

    const pillNode = d3.select(pillRef.current);

    if (pillYPosition === null) {
      setPillYPosition(startY);
    }

    const dragBehavior = d3.drag()
      .on("start", (event) => {
        d3.select(event.sourceEvent.target).style("cursor", "grabbing");
      })
      .on("drag", (event) => {
        let newY = event.y;
        if (newY < startY) newY = startY;
        if (newY > endY) newY = endY;
        setPillYPosition(newY);
      })
      .on("end", (event) => {
        d3.select(event.sourceEvent.target).style("cursor", "grab");
      });

    pillNode.call(dragBehavior);

    return () => {
      pillNode.on(".drag", null);
    };
  }, [showInteraction, startY, endY]);

  const createLinePath = (data, metricKey) => {
    const generator = d3.line()
      .x(d => xScale(d.Year))
      .y(d => yScalePrice(parseFloat(d[metricKey])))
      .defined(d => parseFloat(d[metricKey]) > 0)
      .curve(d3.curveLinear);
    return generator(data);
  };
  
  const serifFont = { fontFamily: "'Libre Baskerville', serif" };

  return (
    <div className="bg-white text-black selection:bg-black selection:text-white" style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}>
      
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&display=swap');
      `}</style>
      <header className="h-screen flex flex-col items-center justify-center relative px-6 bg-white z-10">
        <div className="text-center max-w-4xl">
          <h1 className="text-5xl md:text-5xl font-bold tracking-tighter mb-6" style={serifFont}>
            The Price of a Pill
          </h1>
          <p className="text-xl text-gray-600 leading-relaxed mb-12">
            Medicaid spending is exploding. When drug prices inflate, Medicaid doesn't get more funding. The money comes from other patient services. Swipe your mouse below to see some areas that often get cut:
          </p>
          
          <div className="grid grid-cols-3 gap-6 mt-16 max-w-5xl mx-auto">
            {examples.map((example, idx) => (
              <div 
                key={idx}
                className="relative h-24 flex items-center justify-center cursor-grab active:cursor-grabbing"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX - rect.left;
                  const progress = Math.min(Math.max((x - 20) / (rect.width - 40), 0), 1);
                  setRevealProgress(prev => ({
                    ...prev,
                    [idx]: Math.max(prev[idx] || 0, progress)
                  }));
                }}
                onMouseDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX - rect.left;
                  const progress = Math.min(Math.max((x - 20) / (rect.width - 40), 0), 1);
                  setRevealProgress(prev => ({
                    ...prev,
                    [idx]: Math.max(prev[idx] || 0, progress)
                  }));
                }}
                onMouseLeave={() => {
                  if ((revealProgress[idx] || 0) < 0.5) {
                    setRevealProgress(prev => ({ ...prev, [idx]: 0 }));
                  }
                }}
              >
                <div className="text-2xl font-bold relative w-full text-center" style={serifFont}>
                  <span className="relative z-10 text-white">{example}</span>
                  <span 
                    className="absolute inset-0 flex items-center justify-center text-black z-20"
                    style={{ 
                      clipPath: `inset(0 ${(1 - (revealProgress[idx] || 0)) * 100}% 0 0)`,
                      transition: (revealProgress[idx] || 0) > 0 ? 'clip-path 0.05s linear' : 'clip-path 0.3s ease-out'
                    }}
                  >
                    {example}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="absolute bottom-12 animate-bounce text-gray-400">
          <ArrowDown size={48} strokeWidth={1} />
        </div>
      </header>
      <main ref={containerRef} className="relative flex flex-row h-[400vh] bg-white">
        
        <div className="w-1/3 z-10 relative pointer-events-none">
          
          <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress < 0.35 ? 'opacity-100' : 'opacity-20'}`}>
            <div className="bg-white p-6 rounded-lg pointer-events-auto">
              <h2 className="text-3xl font-bold mb-4" style={serifFont}>
                Humira's Price Explosion
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed mb-4">
                From 2019 to 2023, the average price of Humira (adalimumab), a rheumatoid arthritis drug, increased from ~$2,596 to ~$3,674 per unit. This 41.5% increase far outpaced inflation, which was around 3.5% during that time period.
              </p>
              {!guessSubmitted && (
                <div className="mt-4 p-4 bg-emerald-50 border-2 border-emerald-500 rounded-lg">
                  <p className="text-sm text-slate-700 mb-2 font-semibold">
                    Before you see the answer: Where do you think the biosimilar price was in 2023?
                  </p>
                  <p className="text-xs text-slate-600 mb-3">
                    Click on the chart to the right to place your guess at the 2023 mark.
                  </p>
                  {userGuessY !== null && (
                    <button
                      onClick={() => setGuessSubmitted(true)}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 font-semibold text-sm"
                    >
                      Submit Guess
                    </button>
                  )}
                </div>
              )}
              {guessSubmitted && (
                <div className="mt-4 p-3 bg-slate-100 rounded-lg text-sm text-slate-700">
                  <strong>Guess submitted!</strong> Scroll down to see how close you were.
                </div>
              )}
            </div>
          </div>

          <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress > 0.35 && scrollProgress < 0.65 ? 'opacity-100' : 'opacity-20'}`}>
            <div className="bg-white p-6 rounded-lg">
              <h2 className="text-3xl font-bold mb-4" style={serifFont}>
                An Alternative Option
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed">
                According to the New York Times, Humira's manufacturer, AbbVie, exploited the U.S. patent system until 2023 to preserve its monopoly on Humira. The first biosimilar version came out that year, lowering the cost significantly.
              </p>
            </div>
          </div>

          <div className={`h-screen flex items-center px-12 transition-opacity duration-500 ${scrollProgress > 0.65 ? 'opacity-100' : 'opacity-20'}`}>
            <div className="bg-white p-6 rounded-lg">
              <h2 className="text-3xl font-bold mb-4" style={serifFont}>
                The difference is staggering.
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed">
                Drag the pill down to correct your guess. AbbVie's antitrust actions forced Medicaid to pay exorbitant prices for Humira, when a far cheaper biosimilar alternative could have existed much earlier.
              </p>
            </div>
          </div>

        </div>
        <div className="w-2/3 h-screen sticky top-0 flex items-center justify-center">
           
          <div className="w-full h-full max-w-5xl max-h-[70vh] px-8 relative">
            <svg 
              ref={svgRef} 
              className="w-full h-full overflow-visible" 
              viewBox="0 0 110 110" 
              preserveAspectRatio="xMidYMid meet"
              style={{ 
                cursor: scrollProgress < 0.35 && !guessSubmitted ? 'crosshair' : 'default',
                pointerEvents: 'auto'
              }}
              onClick={(e) => {
                if (scrollProgress < 0.35 && !guessSubmitted && svgRef.current) {
                  e.preventDefault();
                  e.stopPropagation();
                  
                  const rect = svgRef.current.getBoundingClientRect();
                  const svg = svgRef.current;
                  const clickX = e.clientX - rect.left;
                  const clickY = e.clientY - rect.top;
                  const viewBox = svg.viewBox.baseVal;
                  const scaleX = viewBox.width / rect.width;
                  const scaleY = viewBox.height / rect.height;
                  const svgY = clickY * scaleY;
                  const minY = yScalePrice(maxPrice * 1.1);
                  const maxY = yScalePrice(0);
                  const clampedY = Math.max(minY, Math.min(maxY, svgY));
                  setUserGuessY(clampedY);
                }
              }}
            > 
            
              {yScalePrice.ticks(5).map((val) => (
                <g key={`price-tick-${val}`}>
                  <line x1={leftMargin} x2={100 - rightMargin} y1={yScalePrice(val)} y2={yScalePrice(val)} stroke="#e5e7eb" strokeWidth="0.2" />
                  <text x={leftMargin - 2} y={yScalePrice(val)} dy="1" textAnchor="end" className="text-[2.5px] fill-gray-400 font-medium">
                    ${Math.round(val).toLocaleString()}
                  </text>
                </g>
              ))}
              
              <text x="2" y="50" transform="rotate(-90 2 50)" textAnchor="middle" className="text-[3px] fill-red-600 font-bold tracking-widest">
                  HUMIRA UNIT PRICE
              </text>

              {allYears.map((year) => (
                <text key={year} x={xScale(year)} y="106" textAnchor="middle" className="text-[3px] fill-gray-600 font-bold">
                  {year}
                </text>
              ))}
              
              {scrollProgress < 0.35 && !guessSubmitted && (
                <line 
                  x1={xScale(2023)} 
                  x2={xScale(2023)} 
                  y1="0" 
                  y2="100" 
                  stroke="#cbd5e1" 
                  strokeWidth="0.3"
                  strokeDasharray="1 1"
                  opacity="0.5"
                />
              )}
              
              {scrollProgress < 0.35 && userGuessY !== null && !guessSubmitted && (
                <circle 
                  cx={xScale(2023)} 
                  cy={userGuessY} 
                  r="1.5" 
                  fill="#dc2626"
                  opacity="0.7"
                />
              )}
              
              <path 
                d={createLinePath(brandedData, 'price')} 
                fill="none" 
                stroke="#dc2626" 
                strokeWidth="1.5" 
                strokeLinecap="round"
              />

              <path 
                d={createLinePath(biosimilarData, 'price')} 
                fill="none" 
                stroke="#059669" 
                strokeWidth="1.5" 
                strokeLinecap="round"
                opacity={biosimilarPriceOpacity}
                className="transition-opacity duration-700"
              />
              
              {biosimilarPriceOpacity > 0 && (
                  <g>
                      <circle 
                          cx={xScale(2023)} 
                          cy={yScalePrice(biosimilar2023Price || 0)} 
                          r="1.5" 
                          fill="#059669" 
                          className="transition-opacity duration-700"
                      />
                      <text 
                          x={xScale(2023) + 3} 
                          y={yScalePrice(biosimilar2023Price || 0) - (guessSubmitted && userGuessY !== null ? 4 : 0)} 
                          dy="1" 
                          textAnchor="start" 
                          className="text-[3px] fill-emerald-700 font-bold transition-opacity duration-700"
                      >
                          BIOSIMILAR UNIT PRICE
                      </text>
                  </g>
              )}
              
              {guessSubmitted && userGuessY !== null && (
                <>
                  <circle 
                    cx={xScale(2023)} 
                    cy={userGuessY} 
                    r="1.5" 
                    fill="#dc2626"
                  />
                  {biosimilarPriceOpacity > 0 && (
                    <text 
                        x={xScale(2023) + 3} 
                        y={userGuessY} 
                        dy="1" 
                        textAnchor="start" 
                        className="text-[2.5px] fill-red-600 font-bold"
                    >
                        YOUR GUESS
                    </text>
                  )}
                </>
              )}
              {showInteraction && guessSubmitted && userGuessY !== null && (
                  <>
                      <line x1={xPos} x2={xPos} y1={startY} y2={pillYPosition} stroke="#dc2626" strokeWidth="1" strokeDasharray="2 1" />
                      <line x1={xPos} x2={xPos} y1={pillYPosition} y2={endY} stroke="#059669" strokeWidth="1" strokeDasharray="2 1" />
                      
                      <g 
                        ref={pillRef} 
                        transform={`translate(${xPos}, ${pillYPosition})`} 
                        style={{ cursor: 'grab' }} 
                      >
                        <rect 
                          x={-3} y={-6} width={6} height={12} rx={3} 
                          fill="#dc2626" 
                          stroke="#fff" 
                          strokeWidth="0.3"
                          transform="rotate(45)"
                        />
                        <line 
                          x1={-3} 
                          y1={0} 
                          x2={3} 
                          y2={0} 
                          stroke="#fff" 
                          strokeWidth="0.4"
                          transform="rotate(45)"
                        />
                        <PillIcon 
                          x={-6} y={-6} size={12} 
                          strokeWidth={1} 
                          color="#fff"
                          style={{ transform: 'scale(0.03)' }} 
                        />
                      </g>
                  </>
              )}
              
            </svg>
          </div>
        </div>
      </main>
    </div>
  );
}