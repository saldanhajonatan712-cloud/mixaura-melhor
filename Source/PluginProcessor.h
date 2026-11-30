#pragma once
#include "MixAuraDSP.h"
#include <JuceHeader.h>

class MixAuraAudioProcessor : public juce::AudioProcessor
{
public:
    MixAuraAudioProcessor();
    ~MixAuraAudioProcessor() override = default;

    void prepareToPlay(double sampleRate, int samplesPerBlock) override;
    void releaseResources() override {}
    bool isBusesLayoutSupported(const BusesLayout& layouts) const override;
    void processBlock(juce::AudioBuffer<float>&, juce::MidiBuffer&) override;

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }
    const juce::String getName() const override { return JucePlugin_Name; }
    bool acceptsMidi() const override { return false; }
    bool producesMidi() const override { return false; }
    bool isMidiEffect() const override { return false; }
    double getTailLengthSeconds() const override { return 1.0; }
    int getNumPrograms() override { return MixAura::presetCount; }
    int getCurrentProgram() override { return currentPreset; }
    void setCurrentProgram(int index) override;
    const juce::String getProgramName(int index) override;
    void changeProgramName(int, const juce::String&) override {}

    void getStateInformation(juce::MemoryBlock& dest) override;
    void setStateInformation(const void* data, int size) override;

    juce::AudioProcessorValueTreeState& getAPVTS() noexcept { return apvts; }
    void loadPreset(int index);
    float getInputRms() const noexcept { return dsp.getInputRms(); }
    float getOutputRms() const noexcept { return dsp.getOutputRms(); }

private:
    juce::AudioProcessorValueTreeState::ParameterLayout createParameterLayout();
    static void loadPresetParameterValues(juce::AudioProcessorValueTreeState& state,
                                          const MixAura::Preset& preset);

    juce::AudioProcessorValueTreeState apvts;
    MixAura::DSP dsp;
    float parameterValues[15] {};
    int currentPreset = 0;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(MixAuraAudioProcessor)
};
