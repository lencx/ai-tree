import winter from "../audio/winter.mp3";
import launch from "../audio/launch.mp3";
import peony from "../audio/peony.mp3";
import willow from "../audio/willow.mp3";
import warp from "../audio/warp.mp3";

export function createSound(onError: () => void, opening: boolean) {
  const context = new AudioContext({ latencyHint: "interactive" });
  const events = new AbortController();
  const { signal } = events;
  const master = context.createGain();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -11;
  limiter.knee.value = 8;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  limiter.connect(master).connect(context.destination);

  // Keep the score on the audio clock, independent of both RAF and scrubbing.
  const score = context.createGain();
  score.gain.value = 0.69;
  score.connect(limiter);
  const echo = context.createDelay();
  echo.delayTime.value = 0.375;
  const reflection = context.createGain();
  reflection.gain.value = 0;
  score.connect(echo).connect(reflection).connect(limiter);
  const effects = context.createGain();
  effects.connect(limiter);

  async function load(url: string) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error("Unable to load " + url);
    return context.decodeAudioData(await response.arrayBuffer());
  }

  let paused = false;
  const buffers = new Map<string, AudioBuffer>();
  for (const url of [warp, winter, launch, peony, willow]) {
    load(url)
      .then((buffer) => {
        if (signal.aborted) return;
        if (url === winter) {
          const music = context.createBufferSource();
          music.buffer = buffer;
          music.loop = true;
          music.connect(score);
          music.start();
        } else {
          buffers.set(url, buffer);
          if (url === warp && opening) fly();
        }
      })
      .catch(() => {
        if (!signal.aborted) onError();
      });
  }

  // Autoplay policy may leave the context suspended until a real gesture.
  function resume() {
    if (!paused && !signal.aborted && context.state !== "running")
      void context.resume().catch(() => {
        /* A later gesture can unlock playback. */
      });
  }
  for (const event of ["pointerdown", "touchend", "keydown"])
    document.addEventListener(event, resume, {
      signal,
      capture: true,
      passive: true,
    });

  function play(
    url: string,
    volume: number,
    rate: number,
    pan: number,
    delay = 0,
  ) {
    const buffer = buffers.get(url);
    if (!buffer || (url !== warp && (context.state !== "running" || paused)))
      return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const level = context.createGain();
    level.gain.value = volume;
    const position = context.createStereoPanner();
    position.pan.value = Math.max(-0.86, Math.min(0.86, pan));
    if (url === warp) {
      position.pan.setValueAtTime(pan, context.currentTime);
      position.pan.linearRampToValueAtTime(
        -pan,
        context.currentTime + 1.08 / rate,
      );
      position.pan.linearRampToValueAtTime(
        0,
        context.currentTime + 2.15 / rate,
      );
    }
    source.connect(level).connect(position).connect(effects);
    source.start(context.currentTime + delay);
  }

  let lastFlight = -10;
  function fly(soft = false) {
    if (
      !buffers.has(warp) ||
      context.currentTime - lastFlight < (soft ? 2.7 : 0.4)
    )
      return;
    lastFlight = context.currentTime;
    play(warp, soft ? 0.31 : 0.88, soft ? 1.48 : 1, soft ? 0.65 : -0.75);
  }
  let lastBurst = -1,
    lastLaunch = -1,
    lastMix = -1,
    lastSpeed = -1,
    mutedEffects = false;
  return {
    fly,
    pause(value: boolean) {
      paused = value;
      if (paused) void context.suspend();
      else resume();
    },
    move(motion: number, moving: boolean, inSky: boolean, quietSky = false) {
      const now = context.currentTime;
      const mix = inSky ? 0.43 : moving ? 0.69 : 0.49;
      if (lastMix !== mix) {
        score.gain.setTargetAtTime(mix, now, 0.32);
        lastMix = mix;
      }
      // Moving through time changes the space around the notes, never their pitch.
      const speed = inSky ? 0 : Math.min(1, motion);
      if (!moving && speed > 0.78) fly(true);
      if (Math.abs(speed - lastSpeed) > 0.015) {
        reflection.gain.setTargetAtTime(speed * 0.25, now, 0.12);
        lastSpeed = speed;
      }
      if (quietSky !== mutedEffects) {
        mutedEffects = quietSky;
        effects.gain.setTargetAtTime(quietSky ? 0 : 1, now, 0.045);
      }
    },
    launch(x: number, duration: number) {
      if (context.currentTime - lastLaunch < 0.1) return;
      lastLaunch = context.currentTime;
      play(
        launch,
        0.26,
        Math.min(1.16, Math.max(0.76, 0.95 / duration)),
        x / 480,
      );
    },
    burst(x: number, radius: number) {
      // Larger shells have a longer rolling decay. Closely spaced breaks
      // share headroom instead of stacking full-volume transients.
      const now = context.currentTime;
      const large = radius > 222 || (radius > 156 && Math.random() < 0.46);
      const gain =
        (now - lastBurst < 0.18 ? 0.23 : 0.52) * Math.min(1.35, radius / 205);
      lastBurst = now;
      const rate = 1.2 - radius / 720 + 0.24 * (Math.random() - 0.5);
      play(large ? willow : peony, gain, rate, x / 490, 0.045);
      if (radius > 155)
        play(
          willow,
          gain * 0.14,
          rate * 0.69,
          -x / 630,
          0.21 + Math.random() * 0.12,
        );
    },
    dispose() {
      events.abort();
      master.gain.setTargetAtTime(0, context.currentTime, 0.009);
      window.setTimeout(() => void context.close(), 55);
    },
  };
}

export type TreeSound = ReturnType<typeof createSound>;
