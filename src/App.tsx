// src/App.tsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DollarSign, Users, X, ZoomIn, ZoomOut } from 'lucide-react';

// Types
interface Seat {
  id: string;
  col: number;
  x: number;
  y: number;
  priceTier: number;
  status: 'available' | 'reserved' | 'sold' | 'held';
}

interface Row {
  index: number;
  seats: Seat[];
}

interface Section {
  id: string;
  label: string;
  transform: { x: number; y: number; scale: number };
  rows: Row[];
}

interface Venue {
  venueId: string;
  name: string;
  map: { width: number; height: number };
  sections: Section[];
}

// Mock venue data
const mockVenueData: Venue = {
  venueId: "arena-01",
  name: "Metropolis Arena",
  map: { width: 1024, height: 768 },
  sections: [
    {
      id: "A",
      label: "Lower Bowl A",
      transform: { x: 0, y: 0, scale: 1 },
      rows: Array.from({ length: 20 }, (_, rowIdx) => ({
        index: rowIdx + 1,
        seats: Array.from({ length: 25 }, (_, seatIdx) => ({
          id: `A-${rowIdx + 1}-${String(seatIdx + 1).padStart(2, '0')}`,
          col: seatIdx + 1,
          x: 50 + seatIdx * 35,
          y: 50 + rowIdx * 30,
          priceTier: rowIdx < 5 ? 1 : rowIdx < 12 ? 2 : 3,
          status: Math.random() > 0.7 ? (Math.random() > 0.5 ? 'reserved' : 'sold') : 'available'
        }))
      }))
    },
    {
      id: "B",
      label: "Lower Bowl B",
      transform: { x: 0, y: 0, scale: 1 },
      rows: Array.from({ length: 20 }, (_, rowIdx) => ({
        index: rowIdx + 1,
        seats: Array.from({ length: 25 }, (_, seatIdx) => ({
          id: `B-${rowIdx + 1}-${String(seatIdx + 1).padStart(2, '0')}`,
          col: seatIdx + 1,
          x: 50 + seatIdx * 35,
          y: 450 + rowIdx * 30,
          priceTier: rowIdx < 5 ? 1 : rowIdx < 12 ? 2 : 3,
          status: Math.random() > 0.7 ? (Math.random() > 0.5 ? 'reserved' : 'sold') : 'available'
        }))
      }))
    }
  ]
};

// Price tier mapping
const PRICE_TIERS: Record<number, number> = {
  1: 150,
  2: 100,
  3: 75
};

// Seat component
const SeatCircle: React.FC<{
  seat: Seat;
  isSelected: boolean;
  onClick: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  showHeatMap: boolean;
}> = React.memo(({ seat, isSelected, onClick, onKeyDown, showHeatMap }) => {
  const getColor = () => {
    if (isSelected) return '#10b981';
    if (seat.status === 'sold') return '#6b7280';
    if (seat.status === 'reserved') return '#ef4444';
    if (seat.status === 'held') return '#f59e0b';
    if (showHeatMap) {
      return seat.priceTier === 1 ? '#dc2626' : seat.priceTier === 2 ? '#f59e0b' : '#3b82f6';
    }
    return '#3b82f6';
  };

  const isClickable = seat.status === 'available';

  return (
    <circle
      cx={seat.x}
      cy={seat.y}
      r={12}
      fill={getColor()}
      stroke={isSelected ? '#059669' : 'white'}
      strokeWidth={isSelected ? 3 : 1}
      opacity={seat.status === 'available' ? 1 : 0.5}
      style={{ cursor: isClickable ? 'pointer' : 'not-allowed' }}
      onClick={isClickable ? onClick : undefined}
      onKeyDown={isClickable ? onKeyDown : undefined}
      tabIndex={isClickable ? 0 : -1}
      aria-label={`Seat ${seat.id}, ${seat.status}, $${PRICE_TIERS[seat.priceTier]}`}
      role="button"
      className="transition-all duration-200 hover:stroke-2"
    />
  );
});

// Main App
export default function SeatingMapApp() {
  const [venue, setVenue] = useState<Venue | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<Set<string>>(new Set());
  const [focusedSeat, setFocusedSeat] = useState<Seat | null>(null);
  const [showHeatMap, setShowHeatMap] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Load venue data
  useEffect(() => {
    setVenue(mockVenueData);
  }, []);

  // Load selected seats from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('selectedSeats');
    if (saved) {
      setSelectedSeats(new Set(JSON.parse(saved)));
    }
  }, []);

  // Save selected seats to localStorage
  useEffect(() => {
    localStorage.setItem('selectedSeats', JSON.stringify(Array.from(selectedSeats)));
  }, [selectedSeats]);

  // Flatten all seats for easy access
  const allSeats = useMemo(() => {
    if (!venue) return [];
    const seats: Seat[] = [];
    venue.sections.forEach(section => {
      section.rows.forEach(row => {
        seats.push(...row.seats);
      });
    });
    return seats;
  }, [venue]);

  // Get seat details
  const getSeatDetails = useCallback((seatId: string) => {
    return allSeats.find(s => s.id === seatId);
  }, [allSeats]);

  // Handle seat selection
  const toggleSeat = useCallback((seat: Seat) => {
    if (seat.status !== 'available') return;

    setSelectedSeats(prev => {
      const newSet = new Set(prev);
      if (newSet.has(seat.id)) {
        newSet.delete(seat.id);
      } else if (newSet.size < 8) {
        newSet.add(seat.id);
      }
      return newSet;
    });
    setFocusedSeat(seat);
  }, []);

  // Calculate subtotal
  const subtotal = useMemo(() => {
    return Array.from(selectedSeats).reduce((sum, seatId) => {
      const seat = getSeatDetails(seatId);
      return seat ? sum + PRICE_TIERS[seat.priceTier] : sum;
    }, 0);
  }, [selectedSeats, getSeatDetails]);

  // Zoom handlers
  const handleZoomIn = () => setZoom(z => Math.min(z + 0.2, 3));
  const handleZoomOut = () => setZoom(z => Math.max(z - 0.2, 0.5));

  // Pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
    }
  };

  const handleMouseUp = () => setIsDragging(false);

  if (!venue) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        <div className="text-xl">Loading venue...</div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gray-900 text-white flex flex-col">
      {/* Header */}
      <header className="bg-gray-800 p-4 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{venue.name}</h1>
            <p className="text-gray-400 text-sm">Select up to 8 seats</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowHeatMap(!showHeatMap)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              aria-label="Toggle heat map"
            >
              {showHeatMap ? 'Standard View' : 'Heat Map'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Seating Map */}
        <div className="flex-1 relative bg-gray-950">
          {/* Controls */}
          <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
            <button
              onClick={handleZoomIn}
              className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg"
              aria-label="Zoom in"
            >
              <ZoomIn size={20} />
            </button>
            <button
              onClick={handleZoomOut}
              className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg"
              aria-label="Zoom out"
            >
              <ZoomOut size={20} />
            </button>
          </div>

          {/* SVG Map */}
          <div
            className="w-full h-full overflow-hidden"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
          >
            <svg
              width="100%"
              height="100%"
              viewBox={`0 0 ${venue.map.width} ${venue.map.height}`}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center',
                transition: isDragging ? 'none' : 'transform 0.2s'
              }}
            >
              {venue.sections.map(section => (
                <g key={section.id}>
                  {section.rows.map(row =>
                    row.seats.map(seat => (
                      <SeatCircle
                        key={seat.id}
                        seat={seat}
                        isSelected={selectedSeats.has(seat.id)}
                        onClick={() => toggleSeat(seat)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleSeat(seat);
                          }
                        }}
                        showHeatMap={showHeatMap}
                      />
                    ))
                  )}
                </g>
              ))}
            </svg>
          </div>

          {/* Legend */}
          <div className="absolute bottom-4 left-4 bg-gray-800 p-4 rounded-lg">
            <h3 className="font-semibold mb-2">Legend</h3>
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                <span>Available</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-green-500"></div>
                <span>Selected</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-red-500 opacity-50"></div>
                <span>Reserved</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-gray-500 opacity-50"></div>
                <span>Sold</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <aside className="w-80 bg-gray-800 p-6 overflow-y-auto">
          {/* Seat Details */}
          {focusedSeat && (
            <div className="mb-6 p-4 bg-gray-700 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">Seat Details</h3>
                <button
                  onClick={() => setFocusedSeat(null)}
                  className="text-gray-400 hover:text-white"
                  aria-label="Close details"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Seat ID:</span>
                  <span className="font-mono">{focusedSeat.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Status:</span>
                  <span className="capitalize">{focusedSeat.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Price:</span>
                  <span className="font-semibold">${PRICE_TIERS[focusedSeat.priceTier]}</span>
                </div>
              </div>
            </div>
          )}

          {/* Selection Summary */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Users size={20} />
              <h3 className="font-semibold">Selected Seats ({selectedSeats.size}/8)</h3>
            </div>

            {selectedSeats.size === 0 ? (
              <p className="text-gray-400 text-sm">No seats selected</p>
            ) : (
              <div className="space-y-2">
                {Array.from(selectedSeats).map(seatId => {
                  const seat = getSeatDetails(seatId);
                  if (!seat) return null;
                  return (
                    <div
                      key={seatId}
                      className="flex items-center justify-between p-2 bg-gray-700 rounded"
                    >
                      <span className="text-sm font-mono">{seatId}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm">${PRICE_TIERS[seat.priceTier]}</span>
                        <button
                          onClick={() => toggleSeat(seat)}
                          className="text-red-400 hover:text-red-300"
                          aria-label={`Remove seat ${seatId}`}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Subtotal */}
          {selectedSeats.size > 0 && (
            <div className="p-4 bg-green-600 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DollarSign size={20} />
                  <span className="font-semibold">Subtotal</span>
                </div>
                <span className="text-2xl font-bold">${subtotal}</span>
              </div>
              <button className="w-full mt-4 py-2 bg-white text-green-600 font-semibold rounded-lg hover:bg-gray-100 transition-colors">
                Proceed to Checkout
              </button>
            </div>
          )}

          {/* Stats */}
          <div className="mt-6 pt-6 border-t border-gray-700">
            <h3 className="font-semibold mb-3">Venue Stats</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Total Seats:</span>
                <span>{allSeats.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Available:</span>
                <span>{allSeats.filter(s => s.status === 'available').length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Reserved/Sold:</span>
                <span>{allSeats.filter(s => s.status !== 'available').length}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}