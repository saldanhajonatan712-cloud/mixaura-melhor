#include "MixAuraDSP.h"
#include <cmath>

namespace MixAura
{
const Preset presets[presetCount] =
{
    {"Matuê Style",{70,55,30,85,60,-18,6,60,375,22,28,65,7,45,-3}},
    {"Teto Style",{75,60,20,80,70,-20,7,45,250,15,18,40,8,40,-3}},
    {"WIU Style",{68,50,35,78,55,-16,5,55,430,18,35,75,6,35,-3}},
    {"Orochi Style",{72,65,40,60,75,-26,6,25,0,0,10,30,5,70,-4}},
    {"Veigh Style",{70,52,38,75,58,-17,5,50,330,16,26,55,5,38,-3}},
    {"Filipe Ret Style",{55,45,65,55,60,-19,4,30,200,8,15,35,3,45,-3}},
    {"KayBlack Style",{65,58,50,55,72,-24,6,30,160,10,12,30,4,65,-4}},
    {"L7NNON Style",{70,62,45,60,65,-20,5,25,0,0,12,30,4,45,-3}},
    {"Major RD Style",{66,60,42,62,78,-25,7,35,180,12,14,35,6,60,-4}},
    {"MC Cabelinho Style",{68,52,35,78,62,-18,6,65,300,18,25,50,7,42,-3}},
    {"Trap Melódico",{70,50,30,85,55,-18,6,70,400,25,32,70,8,40,-3}},
    {"Trap Dark",{60,45,60,40,55,-22,4,50,500,20,40,85,-2,70,-4}},
    {"Boom Bap",{55,50,70,35,60,-21,4,15,0,0,8,25,0,55,-3}},
    {"Drill BR",{68,62,40,55,80,-27,7,30,140,10,10,25,5,72,-4}},
    {"Rap Consciente",{72,68,45,55,62,-16,5,20,0,0,10,30,3,25,-2}},
    {"Trap Autotune Lead",{75,55,25,92,65,-20,8,60,350,20,30,60,10,35,-3}},
    {"Funk Mandrake",{55,50,55,40,70,-28,5,20,0,0,8,20,2,85,-5}},
    {"Funk Consciente",{68,62,45,60,62,-18,5,35,220,10,16,35,4,40,-3}},
    {"Funk Ostentação",{70,55,35,80,68,-20,6,60,280,15,22,45,8,45,-3}},
    {"Funk Automotivo",{65,60,30,70,80,-30,7,25,120,12,8,20,9,80,-6}},
    {"Funk de Pista",{66,58,40,65,75,-25,6,35,180,12,14,30,6,65,-4}},
    {"Funk Melódico",{70,50,45,75,55,-17,5,55,320,18,30,60,5,35,-3}},
    {"Funk BH",{62,60,40,55,72,-24,6,20,0,0,6,20,4,60,-4}},
    {"Funk 150 BPM",{66,62,35,70,76,-27,7,30,100,10,8,20,7,70,-5}},
    {"Brega Funk",{68,55,40,72,65,-20,6,50,200,16,20,40,6,45,-3}},
    {"Pagode Romântico",{60,48,70,60,50,-15,5,40,280,8,32,60,2,25,-2}},
    {"Pagode Moderno",{68,55,50,72,62,-19,6,45,250,10,25,50,6,35,-3}},
    {"Pagode Ao Vivo",{66,60,50,60,70,-22,6,50,0,0,38,80,4,40,-3}},
    {"Pagode Acústico",{55,45,60,55,45,-10,4,30,0,0,20,40,2,15,-1}},
    {"Pagode Anos 90",{50,45,75,40,55,-17,4,30,200,8,28,55,-1,50,-3}},
    {"Samba de Raiz",{50,50,60,45,55,-12,4,35,0,0,25,50,1,20,-2}},
    {"Pagodão Baiano",{64,58,45,65,72,-24,6,40,150,10,18,40,6,60,-4}}
};

static float dbToGain(float db) { return std::pow(10.0f, db / 20.0f); }

void DSP::prepare(double sampleRate, int maxBlockSize)
{
    sr = sampleRate;
    juce::ignoreUnused(maxBlockSize);
    delayBuffer.setSize(2, juce::jmax(1, static_cast<int>(sr * 1.5)));
    reset();
    inputGain.reset(sr, 0.02);
    outputGain.reset(sr, 0.05);
    bypassMix.reset(sr, 0.03);
}

void DSP::reset()
{
    delayBuffer.clear();
    delayIndex = 0;
    compEnvelope = 0.0f;
    cleanEnv = 0.0f;
    cleanFloor = 0.003f;
    hpL.reset(); hpR.reset(); warmthL.reset(); warmthR.reset();
    mudL.reset(); mudR.reset(); clarityL.reset(); clarityR.reset();
    presenceL.reset(); presenceR.reset(); brightL.reset(); brightR.reset();
    airL.reset(); airR.reset(); deessHighL.reset(); deessHighR.reset();
}

void DSP::setParameters(const float* p, float magicAmount, bool magicEnabled,
                        bool cleanEnabled, bool powered, float inputDb, float masterDb)
{
    const float m = juce::jlimit(0.0f, 1.0f, magicAmount);
    float v[15];
    for (int i = 0; i < 15; ++i) v[i] = p[i];
    if (magicEnabled)
    {
        v[0] = juce::jmin(100.0f, v[0] + 15.0f * m);
        v[1] = juce::jmin(100.0f, v[1] + 15.0f * m);
        v[2] = juce::jmin(100.0f, v[2] + 10.0f * m);
        v[3] = juce::jmin(100.0f, v[3] + 12.0f * m);
        v[4] = juce::jmin(100.0f, v[4] + 15.0f * m);
        v[5] = juce::jmax(-40.0f, v[5] - 10.0f * m);
        v[6] = juce::jmin(12.0f, v[6] + 3.0f * m);
        v[7] = juce::jmin(100.0f, v[7] + 15.0f * m);
        v[10] = juce::jmin(100.0f, v[10] + 6.0f * m);
        v[11] = juce::jmin(60.0f, v[11] + 3.0f * m);
        v[12] = juce::jmin(12.0f, v[12] + 1.5f * m);
        v[13] = juce::jmin(100.0f, v[13] + 12.0f * m);
        v[14] -= 2.0f * m;
    }

    auto setPeaking = [](juce::dsp::IIR::Filter<float>& f, double rate,
                         float freq, float gainDb, float q)
    {
        f.coefficients = juce::dsp::IIR::Coefficients<float>::makePeakFilter(rate, freq, q, dbToGain(gainDb));
    };
    const float clean = v[0] / 100.0f;
    hpL.coefficients = juce::dsp::IIR::Coefficients<float>::makeHighPass(sr, 50.0f + clean * 70.0f);
    hpR.coefficients = juce::dsp::IIR::Coefficients<float>::makeHighPass(sr, 50.0f + clean * 70.0f);
    setPeaking(warmthL, sr, 160.0, (v[2] / 100.0f) * 5.0f, 0.707f);
    setPeaking(warmthR, sr, 160.0, (v[2] / 100.0f) * 5.0f, 0.707f);
    setPeaking(mudL, sr, 300.0, -clean * 3.0f - (v[2] / 100.0f) * 1.5f, 1.1f);
    setPeaking(mudR, sr, 300.0, -clean * 3.0f - (v[2] / 100.0f) * 1.5f, 1.1f);
    setPeaking(clarityL, sr, 2200.0, (v[1] / 100.0f) * 4.5f, 0.9f);
    setPeaking(clarityR, sr, 2200.0, (v[1] / 100.0f) * 4.5f, 0.9f);
    setPeaking(presenceL, sr, 4200.0, (v[4] / 100.0f) * 4.5f, 1.0f);
    setPeaking(presenceR, sr, 4200.0, (v[4] / 100.0f) * 4.5f, 1.0f);
    setPeaking(brightL, sr, 6500.0, v[12] * 0.55f, 0.6f);
    setPeaking(brightR, sr, 6500.0, v[12] * 0.55f, 0.6f);
    setPeaking(airL, sr, 13000.0, (v[3] / 100.0f) * 5.0f, 0.7f);
    setPeaking(airR, sr, 13000.0, (v[3] / 100.0f) * 5.0f, 0.7f);
    deessHighL.coefficients = juce::dsp::IIR::Coefficients<float>::makeHighPass(sr, 5500.0f);
    deessHighR.coefficients = juce::dsp::IIR::Coefficients<float>::makeHighPass(sr, 5500.0f);

    const float depth = juce::jlimit(0.0f, 1.0f, (-v[5]) / 40.0f);
    compThreshold.setCurrentAndTargetValue(v[5]);
    compRatio.setCurrentAndTargetValue(2.0f + depth * 2.5f);
    makeup.setCurrentAndTargetValue(dbToGain(juce::jmin(5.0f, -v[5] * 0.22f)));
    saturation.setTargetValue(v[13] / 100.0f);
    deessDepth.setTargetValue(v[6]);
    cleanAmount.setTargetValue(clean);
    delaySamples.setTargetValue(sr * juce::jlimit(0.001f, 0.8f, v[8] / 1000.0f));
    feedback.setTargetValue(0.15f + (v[9] / 60.0f) * 0.30f);
    delayMix.setTargetValue(v[8] < 1.0f ? 0.0f : (v[9] / 100.0f) * 0.8f);
    reverbMix.setTargetValue((v[10] / 100.0f) * 0.7f);
    width.setTargetValue(v[7] / 100.0f);

    const float boost = (v[2] / 100.0f) * 5.0f * 0.3f
                      + (v[1] / 100.0f) * 4.5f * 0.3f
                      + (v[4] / 100.0f) * 4.5f * 0.3f
                      + juce::jmax(0.0f, v[12]) * 0.55f * 0.3f
                      + (v[3] / 100.0f) * 5.0f * 0.15f;
    const float fxComp = -boost - (v[13] / 100.0f) * 1.5f
                       - (v[10] / 100.0f) * 2.0f
                       - (v[8] < 1.0f ? 0.0f : (v[9] / 100.0f) * 2.5f);
    inputGain.setTargetValue(dbToGain(inputDb));
    outputGain.setTargetValue(dbToGain(juce::jlimit(-30.0f, 6.0f, v[14] + fxComp + masterDb)));
    bypassMix.setTargetValue(powered && !cleanEnabled ? 0.0f : 1.0f);
}

void DSP::process(float* left, float* right, int numSamples)
{
    const int delayLength = juce::jmax(1, delayBuffer.getNumSamples());
    float inputSum = 0.0f, outputSum = 0.0f;
    for (int i = 0; i < numSamples; ++i)
    {
        float dryL = left[i] * inputGain.getNextValue();
        float dryR = right[i] * inputGain.getNextValue();
        inputSum += dryL * dryL + dryR * dryR;

        float xL = hpL.processSample(dryL);
        float xR = hpR.processSample(dryR);

        const float env = juce::jmax(std::abs(xL), std::abs(xR));
        cleanEnv = env > cleanEnv ? 0.98f * cleanEnv + 0.02f * env
                                  : 0.9995f * cleanEnv + 0.0005f * env;
        cleanFloor += (cleanEnv - cleanFloor) * (cleanEnv < cleanFloor ? 0.002f : 0.000004f);
        cleanFloor = juce::jlimit(0.00001f, 0.05f, cleanFloor);
        const float clean = cleanAmount.getNextValue();
        float cleanGain = 1.0f;
        if (clean > 0.001f)
        {
            const float threshold = cleanFloor * 4.0f;
            if (cleanEnv < threshold)
                cleanGain = juce::jmax(dbToGain(-18.0f * clean),
                                       std::pow(cleanEnv / threshold, 1.0f + 2.0f * clean));
        }
        xL *= cleanGain; xR *= cleanGain;

        xL = warmthL.processSample(xL);
        xR = warmthR.processSample(xR);
        xL = mudL.processSample(xL); xR = mudR.processSample(xR);
        xL = clarityL.processSample(xL); xR = clarityR.processSample(xR);
        xL = presenceL.processSample(xL); xR = presenceR.processSample(xR);
        xL = brightL.processSample(xL); xR = brightR.processSample(xR);
        xL = airL.processSample(xL); xR = airR.processSample(xR);

        const float highL = deessHighL.processSample(xL);
        const float highR = deessHighR.processSample(xR);
        const float fullEnv = juce::jmax(std::abs(xL), std::abs(xR));
        const float highEnv = juce::jmax(std::abs(highL), std::abs(highR));
        float deessGr = 0.0f;
        if (highEnv / (fullEnv + 1e-6f) > 0.4f)
            deessGr = juce::jmin(deessDepth.getNextValue(),
                                 20.0f * std::log10((highEnv / (fullEnv + 1e-6f)) / 0.4f) * 2.5f);
        const float deessGain = dbToGain(-juce::jmax(0.0f, deessGr));
        xL = xL - highL + highL * deessGain;
        xR = xR - highR + highR * deessGain;

        const float sat = saturation.getNextValue();
        const float drivenL = std::tanh(xL * (1.0f + sat * 2.0f));
        const float drivenR = std::tanh(xR * (1.0f + sat * 2.0f));
        xL = xL * (1.0f - sat * 0.3f) + drivenL * sat * 0.45f;
        xR = xR * (1.0f - sat * 0.3f) + drivenR * sat * 0.45f;

        const float level = juce::jmax(std::abs(xL), std::abs(xR));
        const float attack = level > compEnvelope ? 0.02f : 0.0005f;
        compEnvelope += (level - compEnvelope) * attack;
        float gain = 1.0f;
        const float threshold = dbToGain(compThreshold.getNextValue());
        if (compEnvelope > threshold)
            gain = std::pow(compEnvelope / threshold, (1.0f / compRatio.getNextValue()) - 1.0f);
        gain *= makeup.getNextValue();
        xL *= gain; xR *= gain;

        const float dl = juce::jlimit(1.0f, static_cast<float>(delayLength - 1),
                                      delaySamples.getNextValue());
        int readIndex = (delayIndex - static_cast<int>(dl) + delayLength) % delayLength;
        const float delayedL = delayBuffer.getSample(0, readIndex);
        const float delayedR = delayBuffer.getSample(1, readIndex);
        const float fb = feedback.getNextValue();
        delayBuffer.setSample(0, delayIndex, xL + delayedL * fb);
        delayBuffer.setSample(1, delayIndex, xR + delayedR * fb);

        const float dm = delayMix.getNextValue();
        float wetL = xL + delayedL * dm;
        float wetR = xR + delayedR * dm;
        const float rm = reverbMix.getNextValue();
        const float cross = width.getNextValue();
        wetL = wetL * (1.0f - rm * 0.15f) + wetR * rm * 0.12f;
        wetR = wetR * (1.0f - rm * 0.15f) + wetL * rm * 0.12f;
        wetL += (delayedR - delayedL) * cross * 0.06f;
        wetR += (delayedL - delayedR) * cross * 0.06f;

        const float bypass = bypassMix.getNextValue();
        float outL = juce::jmap(bypass, dryL, wetL);
        float outR = juce::jmap(bypass, dryR, wetR);
        const float outGain = outputGain.getNextValue();
        outL = std::tanh(outL * outGain);
        outR = std::tanh(outR * outGain);

        left[i] = outL;
        right[i] = outR;
        outputSum += outL * outL + outR * outR;
        delayIndex = (delayIndex + 1) % delayLength;
    }

    inputRmsValue = inputRmsValue * 0.99f + inputSum / juce::jmax(1, numSamples * 2) * 0.01f;
    outputRmsValue = outputRmsValue * 0.99f + outputSum / juce::jmax(1, numSamples * 2) * 0.01f;
    inputRms.store(inputRmsValue);
    outputRms.store(outputRmsValue);
}
}
