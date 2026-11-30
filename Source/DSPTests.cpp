#include "MixAuraDSP.h"
#include <iostream>
#include <cmath>

int main()
{
    MixAura::DSP dsp;
    dsp.prepare(48000.0, 512);
    float values[15] = {62,48,35,71,54,-3,4.5f,28,120,6.5f,22,50,6,75,-6};
    dsp.setParameters(values, 0.60f, true, false, true, 0.0f, 0.0f);

    float l[48000] {}, r[48000] {};
    float toneDb = 0.0f;
    for (int i = 0; i < 48000; ++i)
    {
        const float phase = 2.0f * juce::MathConstants<float>::pi * 1000.0f * i / 48000.0f;
        l[i] = r[i] = std::sin(phase) * 0.2f;
    }
    dsp.process(l, r, 48000);

    float peak = 0.0f;
    for (int i = 4800; i < 48000; ++i)
        peak = juce::jmax(peak, juce::jmax(std::abs(l[i]), std::abs(r[i])));

    if (!(peak > 0.01f && peak < 1.2f))
    {
        std::cerr << "Tone stability failed: peak=" << peak << "\n";
        return 1;
    }
    if (MixAura::presetCount != 32)
    {
        std::cerr << "Preset count mismatch\n";
        return 2;
    }
    if (std::abs(dsp.getOutputRms()) < 0.00001f)
    {
        std::cerr << "Output RMS remained silent\n";
        return 3;
    }
    std::cout << "Mix Aura DSP test OK; peak=" << peak
              << ", outputRMS=" << dsp.getOutputRms()
              << ", presets=" << MixAura::presetCount << "\n";
    return 0;
}
