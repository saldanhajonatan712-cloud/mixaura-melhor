#include "PluginProcessor.h"
#include "PluginEditor.h"

static juce::ParameterID makeId(const char* id) { return juce::ParameterID { id, 1 }; }

MixAuraAudioProcessor::MixAuraAudioProcessor()
    : apvts(*this, nullptr, "MIX_AURA_STATE", createParameterLayout())
{
}

juce::AudioProcessorValueTreeState::ParameterLayout
MixAuraAudioProcessor::createParameterLayout()
{
    std::vector<std::unique_ptr<juce::RangedAudioParameter>> p;
    auto pct = [](const char* id, const char* name, float def)
    {
        return std::make_unique<juce::AudioParameterFloat>(makeId(id), name,
            juce::NormalisableRange<float>(0.0f, 100.0f, 0.1f), def);
    };
    p.push_back(pct("clean", "CLEAN", 62.0f));
    p.push_back(pct("clarity", "CLARITY", 48.0f));
    p.push_back(pct("warmth", "WARMTH", 35.0f));
    p.push_back(pct("air", "AIR", 71.0f));
    p.push_back(pct("presence", "PRESENCE", 54.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>(makeId("comp"), "COMP",
        juce::NormalisableRange<float>(-40.0f, 0.0f, 0.1f), -3.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>(makeId("deess"), "DE-ESS",
        juce::NormalisableRange<float>(0.0f, 12.0f, 0.1f), 4.5f));
    p.push_back(pct("width", "WIDTH", 28.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>(makeId("delay"), "DELAY",
        juce::NormalisableRange<float>(0.0f, 800.0f, 1.0f), 120.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>(makeId("time"), "TIME",
        juce::NormalisableRange<float>(0.0f, 60.0f, 0.1f), 6.5f));
    p.push_back(pct("reverb", "REVERB", 22.0f));
    p.push_back(pct("size", "SIZE", 50.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>(makeId("bright"), "BRIGHT",
        juce::NormalisableRange<float>(-6.0f, 12.0f, 0.1f), 6.0f));
    p.push_back(pct("intensity", "INTENSITY", 75.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>(makeId("output"), "OUTPUT",
        juce::NormalisableRange<float>(-24.0f, 12.0f, 0.1f), -6.0f));
    p.push_back(pct("magicAmount", "MÁGICA AMOUNT", 60.0f));
    p.push_back(std::make_unique<juce::AudioParameterBool>(makeId("magicOn"), "MÁGICA", false));
    p.push_back(std::make_unique<juce::AudioParameterBool>(makeId("cleanBypass"), "CLEAN BYPASS", false));
    p.push_back(std::make_unique<juce::AudioParameterBool>(makeId("power"), "POWER", true));
    p.push_back(std::make_unique<juce::AudioParameterFloat>(makeId("input"), "INPUT",
        juce::NormalisableRange<float>(-24.0f, 12.0f, 0.1f), 0.0f));
    p.push_back(std::make_unique<juce::AudioParameterFloat>(makeId("master"), "MASTER",
        juce::NormalisableRange<float>(-24.0f, 12.0f, 0.1f), -3.0f));
    return { p.begin(), p.end() };
}

void MixAuraAudioProcessor::prepareToPlay(double sampleRate, int samplesPerBlock)
{
    dsp.prepare(sampleRate, samplesPerBlock);
}

bool MixAuraAudioProcessor::isBusesLayoutSupported(const BusesLayout& layouts) const
{
    if (layouts.getMainOutputChannelSet() != juce::AudioChannelSet::stereo()
        && layouts.getMainOutputChannelSet() != juce::AudioChannelSet::mono())
        return false;
    return layouts.getMainInputChannelSet() == layouts.getMainOutputChannelSet();
}

void MixAuraAudioProcessor::processBlock(juce::AudioBuffer<float>& buffer,
                                         juce::MidiBuffer&)
{
    juce::ScopedNoDenormals noDenormals;
    buffer.applyGain(1.0f);
    if (buffer.getNumChannels() < 2)
    {
        const char* ids[15] = {"clean","clarity","warmth","air","presence","comp","deess","width",
                               "delay","time","reverb","size","bright","intensity","output"};
        for (int i = 0; i < 15; ++i)
            parameterValues[i] = *apvts.getRawParameterValue(ids[i]);
        dsp.setParameters(parameterValues,
                          *apvts.getRawParameterValue("magicAmount") / 100.0f,
                          *apvts.getRawParameterValue("magicOn") > 0.5f,
                          *apvts.getRawParameterValue("cleanBypass") > 0.5f,
                          *apvts.getRawParameterValue("power") > 0.5f,
                          *apvts.getRawParameterValue("input"),
                          *apvts.getRawParameterValue("master"));
        float* l = buffer.getWritePointer(0);
        dsp.process(l, l, buffer.getNumSamples());
        return;
    }

    const char* ids[15] = {"clean","clarity","warmth","air","presence","comp","deess","width",
                           "delay","time","reverb","size","bright","intensity","output"};
    for (int i = 0; i < 15; ++i)
        parameterValues[i] = *apvts.getRawParameterValue(ids[i]);
    dsp.setParameters(parameterValues,
                      *apvts.getRawParameterValue("magicAmount") / 100.0f,
                      *apvts.getRawParameterValue("magicOn") > 0.5f,
                      *apvts.getRawParameterValue("cleanBypass") > 0.5f,
                      *apvts.getRawParameterValue("power") > 0.5f,
                      *apvts.getRawParameterValue("input"),
                      *apvts.getRawParameterValue("master"));
    dsp.process(buffer.getWritePointer(0), buffer.getWritePointer(1), buffer.getNumSamples());
}

void MixAuraAudioProcessor::loadPresetParameterValues(juce::AudioProcessorValueTreeState& state,
                                                       const MixAura::Preset& preset)
{
    const char* ids[15] = {"clean","clarity","warmth","air","presence","comp","deess","width",
                           "delay","time","reverb","size","bright","intensity","output"};
    for (int i = 0; i < 15; ++i)
        if (auto* p = state.getParameter(ids[i]))
            p->setValueNotifyingHost(p->convertTo0to1(preset.values[i]));
}

void MixAuraAudioProcessor::loadPreset(int index)
{
    if (index < 0 || index >= MixAura::presetCount)
        return;
    currentPreset = index;
    loadPresetParameterValues(apvts, MixAura::presets[index]);
}

void MixAuraAudioProcessor::setCurrentProgram(int index)
{
    loadPreset(index);
}

const juce::String MixAuraAudioProcessor::getProgramName(int index)
{
    if (index >= 0 && index < MixAura::presetCount)
        return MixAura::presets[index].name;
    return {};
}

void MixAuraAudioProcessor::getStateInformation(juce::MemoryBlock& dest)
{
    if (auto xml = apvts.copyState().createXml())
        copyXmlToBinary(*xml, dest);
}

void MixAuraAudioProcessor::setStateInformation(const void* data, int size)
{
    if (auto xml = getXmlFromBinary(data, static_cast<int>(size)))
        apvts.replaceState(juce::ValueTree::fromXml(*xml));
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter()
{
    return new MixAuraAudioProcessor();
}
