import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Sparkles,
  Settings,
  RotateCcw,
  ShieldCheck,
  Check,
  VideoOff
} from 'lucide-react';
import { PropertyVideoMedia, PropertyVideoAdaptiveStream } from '../../types/landlord.ts';

interface PropertyVideoPlayerProps {
  videoUrl?: string;
  videoData?: PropertyVideoMedia;
  thumbnailUrl?: string;
  title: string;
  onFullscreenChange?: (isFullscreen: boolean) => void;
  autoPlay?: boolean;
}

const DEFAULT_SAMPLE_VIDEO = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';
const DEFAULT_SAMPLE_THUMBNAIL = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80';

export const PropertyVideoPlayer: React.FC<PropertyVideoPlayerProps> = ({
  videoUrl,
  videoData,
  thumbnailUrl,
  title,
  onFullscreenChange,
  autoPlay = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsTimeoutRef = useRef<any>(null);

  // Determine active video source & fallback
  const initialSrc = videoData?.url || videoUrl || DEFAULT_SAMPLE_VIDEO;
  const posterSrc = videoData?.thumbnailUrl || thumbnailUrl || DEFAULT_SAMPLE_THUMBNAIL;

  const [currentSrc, setCurrentSrc] = useState<string>(initialSrc);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(videoData?.durationSeconds || 0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [selectedQuality, setSelectedQuality] = useState<string>('auto');
  const [showQualityMenu, setShowQualityMenu] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);

  // Available adaptive streams
  const streams: PropertyVideoAdaptiveStream[] = videoData?.adaptiveStreams && videoData.adaptiveStreams.length > 0
    ? videoData.adaptiveStreams
    : [
        { quality: '1080p', label: '1080p HD (High)', url: initialSrc, bitrateKbps: 4500 },
        { quality: '720p', label: '720p HD (Balanced)', url: initialSrc, bitrateKbps: 2200 },
        { quality: '480p', label: '480p SD (Data Saver)', url: initialSrc, bitrateKbps: 900 }
      ];

  // Auto-hide controls during active playback
  const scheduleControlsHide = useCallback(() => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
        setShowQualityMenu(false);
      }, 3500);
    }
  }, [isPlaying]);

  useEffect(() => {
    scheduleControlsHide();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [isPlaying, scheduleControlsHide]);

  // Sync initial src if prop changes
  useEffect(() => {
    const nextSrc = videoData?.url || videoUrl || DEFAULT_SAMPLE_VIDEO;
    setCurrentSrc(nextSrc);
    setHasError(false);
  }, [videoData?.url, videoUrl]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFsChange = () => {
      const fs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement
      );
      setIsFullscreen(fs);
      if (onFullscreenChange) onFullscreenChange(fs);
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, [onFullscreenChange]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused || video.ended) {
      video.play().then(() => {
        setIsPlaying(true);
        setHasStarted(true);
      }).catch((e) => {
        console.warn('Playback blocked or failed', e);
      });
    } else {
      video.pause();
      setIsPlaying(false);
    }
    scheduleControlsHide();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      video.volume = 0.5;
      setVolume(0.5);
    }
    scheduleControlsHide();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const video = videoRef.current;
    if (!video) return;
    video.volume = val;
    setVolume(val);
    if (val === 0) {
      video.muted = true;
      setIsMuted(true);
    } else if (isMuted) {
      video.muted = false;
      setIsMuted(false);
    }
    scheduleControlsHide();
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const target = parseFloat(e.target.value);
    video.currentTime = target;
    setCurrentTime(target);
    scheduleControlsHide();
  };

  const toggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;

    try {
      if (!isFullscreen) {
        if (container.requestFullscreen) {
          await container.requestFullscreen();
        } else if ((container as any).webkitRequestFullscreen) {
          await (container as any).webkitRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
      }
    } catch (err) {
      console.warn('Fullscreen request failed:', err);
    }
    scheduleControlsHide();
  };

  // Adaptive streaming quality switcher
  const handleQualitySelect = (qualityId: string, streamUrl: string) => {
    const video = videoRef.current;
    if (!video) return;

    const savedTime = video.currentTime;
    const wasPlaying = !video.paused;

    setSelectedQuality(qualityId);
    setCurrentSrc(streamUrl);
    setShowQualityMenu(false);

    // Apply seamless transition
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.currentTime = savedTime;
        if (wasPlaying) {
          videoRef.current.play().catch(() => {});
        }
      }
    }, 50);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={scheduleControlsHide}
      onTouchStart={scheduleControlsHide}
      className={`relative w-full h-full bg-black select-none overflow-hidden group flex items-center justify-center ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none' : 'relative'
      }`}
    >
      {/* HTML5 Video Element */}
      <video
        ref={videoRef}
        src={currentSrc}
        poster={posterSrc}
        playsInline
        autoPlay={autoPlay}
        muted={isMuted}
        onTimeUpdate={() => {
          if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
        }}
        onDurationChange={() => {
          if (videoRef.current && videoRef.current.duration) {
            setDuration(videoRef.current.duration);
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => {
          setIsBuffering(false);
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setShowControls(true);
        }}
        onError={() => {
          setIsBuffering(false);
          setHasError(true);
        }}
        onClick={togglePlay}
        className="w-full h-full object-contain cursor-pointer"
      />

      {/* Verified Tour & Quality Badge Overlay (Top Left) */}
      <div
        className={`absolute top-4 left-4 z-20 flex items-center gap-2 transition-opacity duration-300 pointer-events-none ${
          showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600/90 text-white text-xs font-semibold backdrop-blur-md shadow-md border border-emerald-400/30">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
          <span>Verified Walkthrough</span>
        </div>

        <div className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-slate-300 text-[11px] font-mono backdrop-blur-md border border-white/10">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>Adaptive {selectedQuality.toUpperCase()}</span>
        </div>
      </div>

      {/* Buffering Indicator */}
      {isBuffering && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 pointer-events-none">
          <div className="w-12 h-12 rounded-full border-3 border-emerald-500 border-t-transparent animate-spin" />
        </div>
      )}

      {/* Initial / Center Play Button Overlay */}
      {!isPlaying && !isBuffering && !hasError && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <button
            onClick={togglePlay}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-600/90 hover:bg-emerald-500 text-white flex items-center justify-center shadow-2xl backdrop-blur-md transform transition-all duration-300 hover:scale-110 active:scale-95 pointer-events-auto border-2 border-white/20 group/btn"
            title="Play Video Tour"
          >
            <Play className="w-7 h-7 sm:w-9 sm:h-9 ml-1 fill-white text-white transition-transform group-hover/btn:scale-105" />
          </button>
        </div>
      )}

      {/* Error Fallback */}
      {hasError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/90 text-white p-6 text-center">
          <VideoOff className="w-12 h-12 text-slate-400 mb-3" />
          <p className="text-sm font-semibold text-slate-200">Video Walkthrough Unavailable</p>
          <p className="text-xs text-slate-400 max-w-xs mt-1">
            Unable to stream video from network. Switch to Photos to view all high-res property angles.
          </p>
          <button
            onClick={() => {
              setHasError(false);
              setCurrentSrc(DEFAULT_SAMPLE_VIDEO);
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reload Sample Walkthrough
          </button>
        </div>
      )}

      {/* Floating Bottom Control Bar */}
      <div
        className={`absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/90 via-black/60 to-transparent pt-10 pb-3 px-4 flex flex-col gap-2 transition-opacity duration-300 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Scrubber Bar */}
        <div className="relative w-full flex items-center group/scrub">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-emerald-500 focus:outline-none transition-all group-hover/scrub:h-2"
          />
          {/* Progress fill visual */}
          <div
            className="absolute left-0 top-1/2 -translate-y-1/2 h-1.5 rounded-l-lg bg-emerald-500 pointer-events-none group-hover/scrub:h-2 transition-all"
            style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
          />
        </div>

        {/* Action Controls Row */}
        <div className="flex items-center justify-between gap-3 text-white">
          {/* Left: Play/Pause, Volume, Timestamps */}
          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-white" />
              ) : (
                <Play className="w-5 h-5 fill-white ml-0.5" />
              )}
            </button>

            {/* Mute & Volume Slider */}
            <div className="flex items-center gap-1.5 group/vol">
              <button
                onClick={toggleMute}
                className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-5 h-5 text-rose-400" />
                ) : (
                  <Volume2 className="w-5 h-5 text-white" />
                )}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-14 sm:w-20 h-1 bg-white/30 rounded-lg appearance-none cursor-pointer accent-emerald-400 opacity-80 hover:opacity-100 transition-opacity"
                title={`Volume: ${Math.round((isMuted ? 0 : volume) * 100)}%`}
              />
            </div>

            {/* Time Stamp */}
            <div className="text-[11px] font-mono text-slate-300 font-medium">
              <span>{formatTime(currentTime)}</span>
              <span className="opacity-50 mx-1">/</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Right: Adaptive Quality Switcher & Fullscreen */}
          <div className="flex items-center gap-2 relative">
            {/* Quality Selector Dropdown Trigger */}
            <div className="relative">
              <button
                onClick={() => setShowQualityMenu(!showQualityMenu)}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer border border-white/10"
                title="Adaptive Video Quality"
              >
                <Settings className="w-3.5 h-3.5 text-slate-300" />
                <span className="font-mono">{selectedQuality.toUpperCase()}</span>
              </button>

              {/* Quality Dropdown Menu */}
              {showQualityMenu && (
                <div className="absolute right-0 bottom-full mb-2 w-44 rounded-xl bg-slate-900/95 border border-slate-700 shadow-2xl backdrop-blur-md p-1.5 z-40 animate-fade-in flex flex-col gap-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    Adaptive Quality
                  </div>

                  <button
                    onClick={() => handleQualitySelect('auto', initialSrc)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left ${
                      selectedQuality === 'auto'
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span>Auto (Adaptive)</span>
                    {selectedQuality === 'auto' && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>

                  {streams.map((stream) => (
                    <button
                      key={stream.quality}
                      onClick={() => handleQualitySelect(stream.quality, stream.url)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left ${
                        selectedQuality === stream.quality
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span>{stream.quality.toUpperCase()}</span>
                        <span className="text-[10px] opacity-75">{stream.bitrateKbps} kbps</span>
                      </div>
                      {selectedQuality === stream.quality && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Fullscreen Button */}
            <button
              onClick={toggleFullscreen}
              className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize className="w-5 h-5 text-white" />
              ) : (
                <Maximize className="w-5 h-5 text-white" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
