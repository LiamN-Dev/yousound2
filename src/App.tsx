import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AudioProvider, useAudio } from './context/AudioContext';
import { Header } from './components/Header';
import { PeriodicTableGate } from './components/PeriodicTableGate';
import { YouTubeMode } from './components/YouTubeMode';
import { SiteBrowserMode } from './components/SiteBrowserMode';
import { LegacyHeader } from './components/LegacyHeader';
import { PersonalizedBar } from './components/PersonalizedBar';
import { SongCard } from './components/SongCard';
import { PlayerBar } from './components/PlayerBar';
import { VisualizerModal } from './components/VisualizerModal';
import { PlaylistModal } from './components/PlaylistModal';
import { AuthModal } from './components/AuthModal';
import { AccountSettingsModal } from './components/AccountSettingsModal';
import { SongRequestModal } from './components/SongRequestModal';
import { ManualSongUploader } from './components/ManualSongUploader';
import { EditSongModal } from './components/EditSongModal';
import { AdminPanel } from './components/AdminPanel';
import { PlaylistsView } from './components/PlaylistsView';
import { LegacyPlaylistsView } from './components/LegacyPlaylistsView';
import { FavoritesView } from './components/FavoritesView';
import { LegacyFavoritesView } from './components/LegacyFavoritesView';
import { PopupDisplay } from './components/PopupDisplay';
import { MaintenanceScreen } from './components/MaintenanceScreen';
import { LoginGate } from './components/LoginGate';
import { PendingApprovalScreen } from './components/PendingApprovalScreen';
import { SuspendedScreen } from './components/SuspendedScreen';
import { AccountLockScreen } from './components/AccountLockScreen';
import { ChatCenter } from './components/ChatCenter';
import { ChatSideNotification } from './components/ChatSideNotification';
import { RadioView } from './components/RadioView';
import { GamesHub } from './components/GamesHub';
import { AIAnswerNotifier } from './components/AIAnswerNotifier';
import { LoginActivityDigest } from './components/LoginActivityDigest';
import { TemporaryPasswordModal } from './components/TemporaryPasswordModal';
import { Song, MaintenanceTab } from './types';
import { Music, ListPlus, KeyRound, Atom } from 'lucide-react';
import { SpotlightShowcase } from './components/SpotlightShowcase';
import { SectionMaintenanceNotice } from './components/SectionMaintenanceNotice';
import { ChristmasEffects } from './components/ChristmasEffects';
import { StatusView } from './components/StatusView';
import { BetterStackAnnouncement } from './components/BetterStackAnnouncement';
import { CosmicHero } from './components/CosmicHero';
import { CosmicBackdrop } from './components/CosmicBackdrop';
import { CosmicCursorAura } from './components/CosmicCursorAura';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const MainAppContent: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const { currentUser, maintenanceState, isAdmin, bannerConfig } = useAuth();
  const { allSongs, adminAllSongs, spotlightConfig, bulkUpdateSongs, refreshSongLibrary, updateSong } = useAudio();
  const christmasMode = !!currentUser?.christmasMode;
  const isDesignBeta = isAdmin || currentUser?.redesignBetaEnabled === true;
  const [spotlightClock, setSpotlightClock] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setSpotlightClock(Date.now()), 15000); return () => window.clearInterval(timer); }, []);
  const spotlightActive = spotlightConfig.enabled
    && (!spotlightConfig.startsAt || new Date(spotlightConfig.startsAt).getTime() <= spotlightClock)
    && (!spotlightConfig.endsAt || new Date(spotlightConfig.endsAt).getTime() > spotlightClock);

  const [isYouTubePromptOpen, setIsYouTubePromptOpen] = useState(false);
  const [isYouTubeModeOpen, setIsYouTubeModeOpen] = useState(false);
  const [isSiteBrowserOpen, setIsSiteBrowserOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'library' | 'radio' | 'playlists' | 'favorites' | 'chat' | 'status' | 'games' | 'admin'>('library');
  const [openChatAssistantRequest, setOpenChatAssistantRequest] = useState(0);
  const handleChatAIRequestHandled = useCallback(() => setOpenChatAssistantRequest(0), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');

  const handleSearchSubmit = async () => {
    const code = searchQuery.trim();
    if (!code) return;
    try {
      const youtubeResponse = await fetch('/api/youtube-mode/activate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const youtubeData = await youtubeResponse.json().catch(() => ({}));
      if (youtubeResponse.ok && youtubeData.success) {
        setSearchQuery('');
        setIsYouTubePromptOpen(true);
        return;
      }

      const browserResponse = await fetch('/api/site-browser/activate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const browserData = await browserResponse.json().catch(() => ({}));
      if (browserResponse.ok && browserData.success) {
        setSearchQuery('');
        setIsSiteBrowserOpen(true);
      }
    } catch (error) {
      console.error('Access-code activation failed:', error);
    }
  };

  // Modals
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isSongRequestOpen, setIsSongRequestOpen] = useState(false);
  const [requestInitialMode, setRequestInitialMode] = useState<'song' | 'feature' | 'bug' | 'mine'>('song');
  const [uploaderEditSong, setUploaderEditSong] = useState<Song | null>(null);
  const [playlistSongTarget, setPlaylistSongTarget] = useState<Song | null>(null);
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false);

  // Dynamic Genres: only genres that are currently assigned to songs in the library
  const dynamicGenres = useMemo(() => {
    const genreSet = new Set<string>();
    allSongs.forEach((song) => {
      if (song.genre && song.genre.trim()) {
        genreSet.add(song.genre.trim());
      }
    });
    const sorted = Array.from(genreSet).sort();
    return ['All', ...sorted];
  }, [allSongs]);

  // Spotlight Songs: specific songs chosen by admin with premium presentation
  const spotlightSongs = useMemo(() => {
    const pool = isAdmin ? adminAllSongs : allSongs;
    return pool
      .filter((s) => s.isSpotlight)
      .sort((a, b) => (a.spotlightOrder ?? 0) - (b.spotlightOrder ?? 0));
  }, [allSongs, adminAllSongs, isAdmin]);

  // The update pop-up can ask the app to open the request window on "My Reports"
  useEffect(() => {
    const open = (e: Event) => {
      const mode = (e as CustomEvent).detail?.mode || 'mine';
      setRequestInitialMode(mode);
      setIsSongRequestOpen(true);
    };
    window.addEventListener('yousong:open-requests', open);
    return () => window.removeEventListener('yousong:open-requests', open);
  }, []);

  // If the currently selected genre no longer exists in any song, reset to 'All'
  useEffect(() => {
    if (selectedGenre !== 'All' && !dynamicGenres.includes(selectedGenre)) {
      setSelectedGenre('All');
    }
  }, [dynamicGenres, selectedGenre]);

  // 1. MANDATORY LOGIN GATE: Nobody can view or see the site until they log in!
  if (!currentUser) {
    return <LoginGate />;
  }

  // 1.5. SUSPENSION GATE: If account is suspended and user is not admin, show appeal screen
  if (currentUser.isSuspended && !isAdmin) {
    return <SuspendedScreen />;
  }

  if (currentUser.isLocked && !isAdmin) return <AccountLockScreen />;

  // 2. APPROVAL GATE: Account must be approved before access
  if (!currentUser.isApproved) {
    return <PendingApprovalScreen />;
  }

  // 3. MAINTENANCE MODE: If active AND user is not admin, show maintenance screen
  if (maintenanceState.enabled && !isAdmin) {
    return (
      <>
        <MaintenanceScreen onOpenAdminAuth={() => setIsAuthOpen(true)} />
        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      </>
    );
  }

  // Filter songs by title, artist, genre, or tags (pinned songs stick to top!)
  const filteredSongs = useMemo(() => {
    return allSongs
      .filter((song) => {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          song.title.toLowerCase().includes(q) ||
          song.artist.toLowerCase().includes(q) ||
          song.genre.toLowerCase().includes(q) ||
          (song.tags && song.tags.some((t) => t.toLowerCase().includes(q))) ||
          (song.typeMood && song.typeMood.toLowerCase().includes(q));

        const matchesGenre =
          selectedGenre === 'All' || song.genre.toLowerCase() === selectedGenre.toLowerCase();

        return matchesSearch && matchesGenre;
      })
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return 0;
      });
  }, [allSongs, searchQuery, selectedGenre]);

  useEffect(() => {
    if (spotlightActive && !isAdmin && (activeTab === 'playlists' || activeTab === 'favorites')) {
      setActiveTab('library');
      setIsPlaylistModalOpen(false);
    }
  }, [spotlightActive, isAdmin, activeTab]);

  useEffect(() => {
    if (!isAdmin && (!currentUser?.isApproved || currentUser?.isSuspended || currentUser?.isLocked) && activeTab === 'games') {
      setActiveTab('library');
    }
  }, [isAdmin, currentUser?.isApproved, currentUser?.isSuspended, currentUser?.isLocked, activeTab]);

  const handleOpenPlaylistModal = (song: Song | null) => {
    if (spotlightActive && !isAdmin) return;
    if (maintenanceState.tabMaintenance?.playlists?.enabled && !isAdmin) {
      setActiveTab('playlists');
      return;
    }
    setPlaylistSongTarget(song);
    setIsPlaylistModalOpen(true);
  };

  const maintenanceKey: MaintenanceTab | null =
    activeTab === 'library' || activeTab === 'playlists' || activeTab === 'favorites' || activeTab === 'chat'
      ? activeTab
      : null;
  const activeMaintenance = maintenanceKey ? maintenanceState.tabMaintenance?.[maintenanceKey] : undefined;
  const activeMaintenanceTitle = activeTab === 'playlists'
    ? 'Playlists'
    : activeTab === 'favorites'
      ? 'Favorites'
      : activeTab === 'chat'
        ? 'Chat'
        : 'Music Library';

  const Navigation = isDesignBeta ? Header : LegacyHeader;

  return (
    <div className={isDesignBeta ? 'ys-app-shell min-h-screen relative text-slate-900 dark:text-slate-100 selection:bg-blue-600/30 selection:text-blue-900 dark:selection:text-blue-200 transition-colors' : 'min-h-screen relative text-slate-900 dark:text-slate-100 selection:bg-blue-600/30 selection:text-blue-900 dark:selection:text-blue-200 transition-colors'}>
      {isDesignBeta && <><CosmicBackdrop /><CosmicCursorAura /></>}
      {christmasMode && <ChristmasEffects />}
      {isDesignBeta && <div className="ys-ambient-backdrop fixed inset-0 overflow-hidden pointer-events-none z-0" />}
      {isDesignBeta && <div className="fixed inset-0 overflow-hidden pointer-events-none z-0 hidden dark:block">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[400px] bg-blue-600/[0.06] rounded-full blur-[140px]" />
        <div className="absolute top-1/3 -right-20 w-[500px] h-[500px] bg-indigo-600/[0.04] rounded-full blur-[150px]" />
      </div>}

      {/* Top Bar with Navigation & Theme Toggle */}
      <div className="relative z-30">
        <Navigation
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedGenre={selectedGenre}
          setSelectedGenre={setSelectedGenre}
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenAccount={() => setIsAccountOpen(true)}
          onOpenSongRequest={() => setIsSongRequestOpen(true)}
          onSearchSubmit={handleSearchSubmit}
        />
      </div>

      {/* Main View Area */}
      <main className={(isDesignBeta ? 'ys-main-content ' : '') + 'relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4'}>
        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          className={isDesignBeta ? "ys-page-transition" : ""}
          initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.992 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -10, scale: 0.996 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.38, ease: [0.22, 1, 0.36, 1] }}
        >
        {activeMaintenance?.enabled && !isAdmin ? (
          <SectionMaintenanceNotice title={activeMaintenanceTitle} message={activeMaintenance.message} />
        ) : (
          <>
        {activeTab === 'library' && (
          <div className="space-y-6 pb-28">
            {isDesignBeta && !spotlightActive && <CosmicHero
              onOpenRadio={() => setActiveTab('radio')}
              onExploreLibrary={() => document.getElementById('ys-library-feed')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            />}
            {isDesignBeta && !spotlightActive && <section className="relative overflow-hidden rounded-2xl border border-cyan-300/15 bg-gradient-to-r from-[#081827] via-[#111a32] to-[#17152e] px-4 py-3 text-white shadow-lg sm:px-5">
              <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 overflow-hidden opacity-50">
                <motion.div
                  className="h-full w-full bg-gradient-to-r from-transparent via-cyan-300/[.07] to-transparent"
                  animate={{ x: ['-100%', '220%'] }}
                  transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                />
              </div>
              <div className="relative flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300 opacity-40" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-cyan-300" />
                  </span>
                  <span className="text-[9px] font-black uppercase tracking-[.2em] text-cyan-100">Your soundspace · live catalog</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-semibold text-slate-300">
                  <span><strong className="mr-1.5 text-sm tabular-nums text-white">{allSongs.length}</strong>tracks</span>
                  <span><strong className="mr-1.5 text-sm tabular-nums text-white">{dynamicGenres.length}</strong>genres</span>
                  <span><strong className="mr-1.5 text-sm tabular-nums text-white">{allSongs.filter(song => song.featured).length}</strong>featured picks</span>
                </div>
              </div>
            </section>}
            {spotlightActive ? (
              /* When Spotlight is active, ONLY spotlight songs appear and all other bars/things are hidden */
              <SpotlightShowcase
                spotlightSongs={spotlightSongs}
                spotlightConfig={spotlightConfig}
                onOpenPlaylistModal={handleOpenPlaylistModal}
                onOpenAdminSpotlightSettings={() => setActiveTab('admin')}
              />
            ) : (
              <>
                {/* Manual Song Upload Studio */}
                {isAdmin && <ManualSongUploader />}

                {/* Personalized Bar: "Songs You Might Like" */}
                <PersonalizedBar onOpenPlaylistModal={handleOpenPlaylistModal} />

                {/* Genre Filter Bar & Counter */}
                <div id="ys-library-feed" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 scroll-mt-24">
                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 w-fit overflow-x-auto max-w-full">
                    {dynamicGenres.map((g) => (
                      <button
                        key={g}
                        onClick={() => setSelectedGenre(g)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-all ${
                          selectedGenre.toLowerCase() === g.toLowerCase()
                            ? 'bg-white dark:bg-blue-600/20 text-blue-600 dark:text-blue-300 border border-slate-200 dark:border-blue-500/30 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3">
                    <span>
                      Showing <span className="text-slate-900 dark:text-white font-semibold">{filteredSongs.length}</span> {filteredSongs.length === 1 ? 'track' : 'tracks'}
                    </span>
                    <button
                      onClick={() => setIsSongRequestOpen(true)}
                      className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-medium"
                    >
                      <ListPlus className="w-3 h-3" />
                      <span>Request a song</span>
                    </button>
                  </div>
                </div>

                {/* Songs Grid */}
                {filteredSongs.length === 0 ? (
                  <div className="py-16 text-center liquid-glass-surface rounded-3xl border border-slate-200 dark:border-white/10 p-8 space-y-3">
                    <Music className="w-12 h-12 text-slate-400 dark:text-slate-600 mx-auto" />
                    {allSongs.length === 0 ? (
                      <>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                          Your Music Library is Empty
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                          Your library is empty. Use the Manual Song Upload Studio above to upload MP3 files and cover art directly to Google Drive.
                        </p>
                      </>
                    ) : (
                      <>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">No Songs Matched Your Search</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                          Try searching with different terms, or request to add this track!
                        </p>
                      </>
                    )}
                    <div className="pt-2">
                      <button
                        onClick={() => setIsSongRequestOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all shadow-md"
                      >
                        <ListPlus className="w-4 h-4" />
                        <span>Submit Song Request</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                    {filteredSongs.map((song) => (
                      <SongCard
                        key={song.id}
                        song={song}
                        onOpenPlaylistModal={handleOpenPlaylistModal}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Tab 2: Playlists */}
        {activeTab === 'playlists' && (
          isDesignBeta ? <PlaylistsView onOpenPlaylistModal={handleOpenPlaylistModal} /> : <LegacyPlaylistsView onOpenPlaylistModal={handleOpenPlaylistModal} />
        )}

        {/* Tab 3: Favorites */}
        {activeTab === 'favorites' && (
          isDesignBeta ? <FavoritesView onOpenPlaylistModal={handleOpenPlaylistModal} /> : <LegacyFavoritesView onOpenPlaylistModal={handleOpenPlaylistModal} />
        )}

        {/* Tab 4: Chat & School Messaging */}
        {activeTab === 'chat' && <ChatCenter openAIRequestId={openChatAssistantRequest} onAIRequestHandled={handleChatAIRequestHandled} />}

        {/* Tab 5: Admin Panel */}
        {activeTab === 'status' && <StatusView />}
        {activeTab === 'games' && (isAdmin || (currentUser.isApproved && !currentUser.isSuspended && !currentUser.isLocked)) && (
          <GamesHub isAdmin={isAdmin} />
        )}

        {activeTab === 'admin' && isAdmin && <AdminPanel />}
          </>
        )}
        </motion.div>
        </AnimatePresence>
        <RadioView active={activeTab === 'radio'} />
      </main>

      {/* Floating Bottom Player */}
      <PlayerBar />

      {/* 5-Second Side Popup Notification for incoming chats */}
      {!maintenanceState.tabMaintenance?.chat?.enabled || isAdmin ? (
        <ChatSideNotification
          isChatActive={activeTab === 'chat'}
          onOpenChat={() => setActiveTab('chat')}
        />
      ) : null}

      {/* Full Screen Visualizer Modal */}
      <VisualizerModal />

      {/* Add To Playlist Modal */}
      <PlaylistModal
        isOpen={isPlaylistModalOpen}
        onClose={() => setIsPlaylistModalOpen(false)}
        songToAdd={playlistSongTarget}
      />

      {/* Auth / Account Request Modal */}
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />

      {/* Account Settings & Password Modal */}
      <AccountSettingsModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
      />

      {/* User Song Request Modal */}
      <SongRequestModal
        isOpen={isSongRequestOpen}
        initialMode={requestInitialMode}
        featureRequestsMaintenance={maintenanceState.tabMaintenance?.featureRequests}
        onClose={() => {
          setIsSongRequestOpen(false);
          setRequestInitialMode('song');
        }}
      />

      {/* One bundled catch-up alert for song, chat, feature and bug updates after login */}
      <LoginActivityDigest />
      <AIAnswerNotifier enabled={!!currentUser && (isAdmin || currentUser.aiBetaEnabled === true)} onOpenAI={() => { setOpenChatAssistantRequest(value => value + 1); setActiveTab('chat'); }} />

      {/* Edit Song Modal from Uploader */}
      {uploaderEditSong && (
        <EditSongModal
          song={uploaderEditSong}
          isOpen={!!uploaderEditSong}
          onClose={() => setUploaderEditSong(null)}
          availableGenres={dynamicGenres}
        />
      )}

      {/* Mandatory Temporary Password Modal with Working Change Form */}
      {currentUser.temporaryPasswordAssigned && (
        <TemporaryPasswordModal />
      )}

      {/* Broadcast Popups Display */}
      <PopupDisplay />

      {isYouTubePromptOpen && (
        <div className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="youtube-activate-title" className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111a2a] p-6 text-white shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-red-400/20 bg-red-500/10 text-red-300">
              <Music className="h-6 w-6" />
            </div>
            <h2 id="youtube-activate-title" className="mt-4 text-center text-lg font-semibold">Activate YouTube Mode?</h2>
            <p className="mt-2 text-center text-sm leading-6 text-slate-400">YouTube search and the embedded video player will open inside YouSound.</p>
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setIsYouTubePromptOpen(false)} className="flex-1 rounded-xl border border-white/10 bg-white/[.06] px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/10">Cancel</button>
              <button type="button" onClick={() => { setIsYouTubePromptOpen(false); setIsYouTubeModeOpen(true); }} className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-500">Activate</button>
            </div>
          </section>
        </div>
      )}
      {isYouTubeModeOpen && <YouTubeMode onClose={() => setIsYouTubeModeOpen(false)} />}
      {isSiteBrowserOpen && <SiteBrowserMode onClose={() => setIsSiteBrowserOpen(false)} />}
    </div>
  );
};

const AppRouteContent: React.FC = () => {
  const { currentUser } = useAuth();
  const periodicTableRestricted = !!currentUser?.periodicTableOnly && currentUser.role !== 'admin';
  const [route, setRoute] = useState<'learn' | 'music'>(() => window.location.pathname === '/music' ? 'music' : 'learn');

  useEffect(() => {
    const syncRoute = () => setRoute(periodicTableRestricted ? 'learn' : window.location.pathname === '/music' ? 'music' : 'learn');
    if (periodicTableRestricted && window.location.pathname !== '/') window.history.replaceState({}, '', '/');
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, [periodicTableRestricted]);

  const enterYouSound = () => {
    if (window.location.pathname !== '/music') window.history.pushState({}, '', '/music');
    setRoute('music');
  };

  const returnToPeriodicTable = () => {
    if (window.location.pathname !== '/') window.history.pushState({}, '', '/');
    setRoute('learn');
  };

  return periodicTableRestricted || route === 'learn'
    ? <PeriodicTableGate onEnterYouSound={periodicTableRestricted ? () => {} : enterYouSound} />
    : <>
        <MainAppContent />
        <button
          type="button"
          onClick={returnToPeriodicTable}
          title="Return to the periodic table"
          aria-label="Return to the periodic table"
          className="fixed bottom-24 right-4 z-[160] inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-slate-950/95 px-4 py-3 text-xs font-semibold text-cyan-100 shadow-[0_12px_40px_rgba(0,0,0,.45)] backdrop-blur-xl transition hover:border-cyan-200/60 hover:bg-cyan-950 focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <Atom size={16} />
          <span>Periodic Table</span>
        </button>
      </>;
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AudioProvider>
          <BetterStackAnnouncement />
          <AppRouteContent />
        </AudioProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
