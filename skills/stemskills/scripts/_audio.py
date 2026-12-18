# SPDX-License-Identifier: Apache-2.0
"""Shared audio helpers for the StemSkills scripts. Needs numpy and soundfile."""
from __future__ import annotations

import numpy as np
import soundfile as sf

EPS = 1e-12


def load(path: str) -> tuple[np.ndarray, int]:
    """Return (samples shaped [n, channels] as float64, sample rate)."""
    data, rate = sf.read(path, dtype="float64", always_2d=True)
    return data, rate


def mono(data: np.ndarray) -> np.ndarray:
    return data.mean(axis=1)


def resample(signal: np.ndarray, rate: int, target: int) -> np.ndarray:
    """Linear resampling; good enough for measuring, not for audio you keep."""
    if rate == target:
        return signal
    length = int(round(len(signal) * target / rate))
    return np.interp(np.linspace(0, len(signal) - 1, length), np.arange(len(signal)), signal)


def db(value: float) -> float:
    return float(20 * np.log10(max(value, EPS)))


def rms(signal: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(signal)))) if len(signal) else 0.0


def stft_mag(signal: np.ndarray, n_fft: int = 2048, hop: int = 512) -> np.ndarray:
    """Magnitude spectrogram shaped [frames, bins]."""
    if len(signal) < n_fft:
        signal = np.pad(signal, (0, n_fft - len(signal)))
    frames = 1 + (len(signal) - n_fft) // hop
    index = np.arange(n_fft)[None, :] + hop * np.arange(frames)[:, None]
    return np.abs(np.fft.rfft(signal[index] * np.hanning(n_fft), axis=1))


def envelope(signal: np.ndarray, hop: int = 512, win: int = 2048) -> np.ndarray:
    """RMS level per frame."""
    if len(signal) < win:
        signal = np.pad(signal, (0, win - len(signal)))
    frames = 1 + (len(signal) - win) // hop
    index = np.arange(win)[None, :] + hop * np.arange(frames)[:, None]
    return np.sqrt(np.mean(np.square(signal[index]), axis=1))


def onset_strength(mag: np.ndarray) -> np.ndarray:
    """Spectral flux on a log magnitude spectrogram, one value per frame."""
    floor = 0.02 * mag.max() if mag.size and mag.max() > 0 else 1.0
    log = np.log1p(mag / floor)
    flux = np.maximum(0, np.diff(log, axis=0)).sum(axis=1)
    return np.concatenate([[0.0], flux])


def pick_onsets(strength: np.ndarray, rate: int, hop: int, min_gap: float = 0.05) -> np.ndarray:
    """Onset times in seconds: local peaks above a moving threshold."""
    if not len(strength) or strength.max() <= 0:
        return np.array([])
    norm = strength / strength.max()
    span = max(1, int(0.1 * rate / hop))
    padded = np.pad(norm, span, mode="edge")
    local = np.array([padded[i : i + 2 * span + 1].mean() for i in range(len(norm))])
    gap = max(1, int(min_gap * rate / hop))
    picked: list[int] = []
    for i in range(1, len(norm) - 1):
        if norm[i] > local[i] + 0.1 and norm[i] >= norm[i - 1] and norm[i] > norm[i + 1]:
            if picked and i - picked[-1] < gap:
                if norm[i] > norm[picked[-1]]:
                    picked[-1] = i
            else:
                picked.append(i)
    return np.array(picked) * hop / rate


def best_lag(a: np.ndarray, b: np.ndarray, max_lag: int) -> int:
    """Samples to delay b by so it lines up with a (negative: b is late)."""
    size = 1 << int(np.ceil(np.log2(len(a) + len(b))))
    cross = np.fft.irfft(np.fft.rfft(a, size) * np.conj(np.fft.rfft(b, size)), size)
    lags = np.concatenate([np.arange(0, max_lag + 1), np.arange(-max_lag, 0)])
    values = np.concatenate([cross[: max_lag + 1], cross[-max_lag:]])
    return int(lags[int(np.argmax(values))])


def shift(signal: np.ndarray, lag: int) -> np.ndarray:
    """Delay (lag > 0) or advance (lag < 0) a signal, keeping its length."""
    if lag == 0:
        return signal
    out = np.zeros_like(signal)
    if lag > 0:
        out[lag:] = signal[:-lag]
    else:
        out[:lag] = signal[-lag:]
    return out


def corr(a: np.ndarray, b: np.ndarray) -> float:
    n = min(len(a), len(b))
    if n < 2:
        return 0.0
    a, b = a[:n] - a[:n].mean(), b[:n] - b[:n].mean()
    denom = float(np.sqrt((a * a).sum() * (b * b).sum()))
    return float((a * b).sum() / denom) if denom > EPS else 0.0
