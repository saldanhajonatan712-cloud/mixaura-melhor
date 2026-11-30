#pragma once
#include <juce_dsp/juce_dsp.h>
#include <juce_audio_basics/juce_audio_basics.h>

namespace MixAura
{
static constexpr int presetCount = 32;

struct Preset
{
    const char* name;
    float values[15];
};

extern const Preset presets[presetCount];

class DSP
{
public:
    void prepare(double sampleRate, int maxBlockSize);
    void reset();
    void setParameters(const float* values, float magicAmount, bool magicEnabled,
                       bool cleanEnabled, bool powered, float inputDb, float masterDb);
    void process(float* left, float* right, int numSamples);
    float getInputRms() const noexcept { return inputRms.load(); }
    float getOutputRms() const noexcept { return outputRms.load(); }

private:
    double sr = 44100.0;
    juce::SmoothedValue<float> inputGain { 1.0f };
    juce::SmoothedValue<float> outputGain { 1.0f };
    juce::SmoothedValue<float> bypassMix { 0.0f };

    juce::dsp::IIR::Filter<float> hpL, hpR;
    juce::dsp::IIR::Filter<float> warmthL, warmthR;
    juce::dsp::IIR::Filter<float> mudL, mudR;
    juce::dsp::IIR::Filter<float> clarityL, clarityR;
    juce::dsp::IIR::Filter<float> presenceL, presenceR;
    juce::dsp::IIR::Filter<float> brightL, brightR;
    juce::dsp::IIR::Filter<float> airL, airR;
    juce::dsp::IIR::Filter<float> deessHighL, deessHighR;

    juce::AudioBuffer<float> delayBuffer;
    int delayIndex = 0;
    juce::SmoothedValue<float> delaySamples;
    juce::SmoothedValue<float> feedback;
    juce::SmoothedValue<float> delayMix;

    juce::SmoothedValue<float> reverbMix;
    juce::SmoothedValue<float> width;
    juce::SmoothedValue<float> saturation;
    juce::SmoothedValue<float> compThreshold;
    juce::SmoothedValue<float> compRatio;
    juce::SmoothedValue<float> makeup;
    juce::SmoothedValue<float> deessDepth;
    juce::SmoothedValue<float> cleanAmount;

    float compEnvelope = 0.0f;
    float cleanEnv = 0.0f;
    float cleanFloor = 0.003f;
    float inputRmsValue = 0.0f;
    float outputRmsValue = 0.0f;
    std::atomic<float> inputRms { 0.0f };
    std::atomic<float> outputRms { 0.0f };
};
}
