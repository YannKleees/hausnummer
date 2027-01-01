"""Composes the music of the film and mixes it with rain and city sound; no samples are used."""
import sys, wave
import numpy as np
SR, rng = 44100, np.random.default_rng(3)
D = [float(x) for x in sys.argv[2].split(",")]; at = np.r_[0, np.cumsum(D)]; N = int(SR * (at[-1] + .05)); L, R = np.zeros(N), np.zeros(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(t, s, v=1, pan=0):
    i = int(t * SR); s = s[: max(0, N - i)]; L[i:i + len(s)] += s * v * np.sqrt((1 - pan) / 2); R[i:i + len(s)] += s * v * np.sqrt((1 + pan) / 2)
def mallet(m, d=1.6):
    t = np.arange(int(d * SR)) / SR; f = hz(m); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 4.2) + .35 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 16) + .12 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t * 40)) * np.minimum(1, t * 400)
def pad(ms, d):
    t = np.arange(int((d + 1.2) * SR)) / SR; e = np.minimum(1, t / .9) * np.clip((d + 1.2 - t) / 1.4, 0, 1); s = 0
    for m in ms:
        for c in (-.06, .05): f = hz(m + c); s = s + sum(np.sin(2 * np.pi * f * k * t + k) / k ** 2.1 for k in range(1, 6))
    return s * e / len(ms) / 2
def bass(m, d):
    t = np.arange(int(d * SR)) / SR; f = hz(m); return np.tanh(1.5 * (np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t))) * np.minimum(1, t * 120) * np.exp(-t * 2.4)
def kick():
    t = np.arange(int(.3 * SR)) / SR; return np.sin(2 * np.pi * (46 * t + 9 * (1 - np.exp(-t * 32)))) * np.exp(-t * 13)
def hiss(d, k): t = np.arange(int(d * SR)) / SR; n = rng.standard_normal(len(t)); return np.diff(n, prepend=0) * np.exp(-t * k)
def soft(n, a):
    F = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.irfft(F * a(f), n); return s / np.abs(s).max()
B = 60 / 104; CH = [(53, 57, 60, 64), (48, 55, 59, 64), (50, 57, 60, 65), (46, 53, 58, 62)]; ARP = [0, 2, 1, 3, 2, 1, 3, 2]
stop = at[-2]
# the problem: a friendly chord that goes wrong, then silence, then the lamp flickers and the music starts
NAME = sys.argv[3].split(","); I = {n: k for k, n in enumerate(NAME)}; T = lambda n: at[I[n]]
start = T("S1") + 3.2
put(0, pad((53, 57, 60, 64), T("P2") - .4), .10); [put(.5 + i * .42, mallet(n, 2), .13, (-1) ** i * .3) for i, n in enumerate((65, 69, 72, 76, 72, 77))]
put(T("P2"), pad((38, 45, 50, 53), T("P5") - T("P2") - .4), .13)
for n in ("P2", "P3", "P4", "P5"): put(T(n), kick(), .5); put(T(n), mallet(38, 3), .3); put(T(n) + .02, mallet(53, 2.4), .10)
t = T("P2") + 1.1
while t < T("P5") - .3: put(t, kick(), .17); put(t + .24, kick(), .10); t += 1.15
for u in (.3, .5, .72): put(T("S1") + u, hiss(.05, 90) * .5, .35); put(T("S1") + u, mallet(88, .3), .06)
for i, n in enumerate((53, 60, 65, 69, 72)): put(T("S1") + .75 + i * .11, mallet(n, 3.2), .2)
put(T("S1") + 2.9, soft(int(.9 * SR), lambda f: (f > 200) / (1 + (f / 1800) ** 2)) * np.linspace(0, 1, int(.9 * SR)) ** 2, .16)
for i in range(20): put(T("02") + .4 + i / 17, hiss(.02, 260), .16, .1)
t, bar = start, 0
while t < stop - .2:
    c = CH[bar % 4]; quiet = T('06') - .3 < t < T('08') - .6; put(t, pad(c, 4 * B), .085)
    for k in range(8):
        u = t + k * B / 2
        if u > stop: break
        put(u, mallet(c[ARP[k]] + (24 if k in (3, 6) and bar % 2 else 12)), .13 if not quiet else .09, (-1) ** k * .35)
        if bar > 1 and not quiet: put(u + B / 4, hiss(.045, 110), .035, .25)
    if bar > 0 and not quiet:
        for k in range(4): put(t + k * B, kick(), .30)
        for k in (0, 1.5, 2.5): put(t + k * B, bass(c[0] - 12, B * 1.3), .17)
    t += 4 * B; bar += 1
for m, d in ((53, 0), (60, .06), (65, .12), (69, .18), (72, .24), (77, .34)): put(at[-2] + .15 + d, mallet(m, 3.5), .24)
put(at[-2] + .1, pad((41, 53, 60, 69), 4.1), .13)
# street in the noise scene, rain in the rain scene
def scene(n, s, v): k = I[n]; d = len(s) / SR; e = np.minimum(1, np.arange(len(s)) / SR / .6) * np.clip((d - np.arange(len(s)) / SR) / .8, 0, 1); put(at[k] + .1, s * e, v)
road = lambda n: soft(int(D[I[n]] * SR), lambda f: 1 / (1 + (f / 260) ** 2) * (f > 40)); rain = lambda n: soft(int(D[I[n]] * SR), lambda f: (f > 500) / (1 + (f / 5200) ** 2))
scene("P2", road("P2"), .34); scene("P3", rain("P3"), .24); scene("03", road("03"), .18); scene("04", rain("04"), .15)
x = np.stack([L, R], 1); d = int(.11 * SR)
for g, k in ((.20, 1), (.12, 2), (.07, 3)): y = np.zeros_like(x); y[d * k:] = x[:-d * k, ::-1]; x = x + g * y
x *= np.clip((N - np.arange(N)) / SR / 1.2, 0, 1)[:, None]; x = np.tanh(x / np.abs(x).max() * 1.5); x *= .70 / np.abs(x).max()
w = wave.open(sys.argv[1], "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes()); w.close(); print(N / SR, "s")
