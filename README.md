# Sistem Kontrol Dasar (AEK3CAB3)

__URL: https://auralius.github.io/AEK3CAB3/__

---

This project introduces undergraduate students to feedback control through affordable physical experiments and browser-based simulations. The goal is not simply to tune a PID controller, but to understand the dynamics of a physical system, translate mathematical models into executable code, and validate control strategies using experimental data.

## Physical systems

The project covers thermal, fluid and electromechanical systems through four hands-on experimental platforms.

| Domain | Experimental system | Control input | Controlled variable |
| --- | --- | --- | --- |
| Thermal | Resistive heater | Heater PWM duty cycle | Temperature |
| Fluid (pneumatic) | Pressure vessel with a small continuous leak | Pump PWM duty cycle | Pressure |
| Electromechanical | DC motor with quadrature encoder | Motor PWM command | Angular position and/or speed |
| Electromechanical | Four-wire BLDC processor fan | 25 kHz PWM duty cycle | Rotational speed (RPM) |

Although these plants have different physical characteristics, they share the same fundamental feedback-control principles. Students can investigate time constants, time delay, actuator limitations, disturbances and nonlinear behavior using inexpensive sensors, actuators and microcontrollers.

## Learning objectives

Students are encouraged to:

1. Understand the physical plant and derive a mathematical model.
2. Collect open-loop step-response data and identify the system dynamics.
3. Discretize continuous-time models and control laws for digital implementation.
4. Design and implement P, PI, PD and PID controllers, where appropriate.
5. Evaluate tracking performance, overshoot, settling time, steady-state error and disturbance rejection.
6. Explain the differences between simulated and measured responses, including the effects of sampling, noise and actuator saturation.

The emphasis is on implementing and understanding the control algorithm, rather than treating a ready-made PID library as a black box.

## Virtual laboratories

Before experimenting with physical hardware, students can build their understanding of feedback control using these interactive, browser-based laboratories. No software installation is required.

| Laboratory | Explore |
| --- | --- |
| [Particle Control Lab](https://auralius.github.io/Particle_Control_Lab/) | Position tracking, damping and disturbance rejection |
| [Heater Control Lab](https://auralius.github.io/Heater_Control_Lab/) | Temperature control, slow dynamics and time delay |
| [Two-Tank Control Lab](https://auralius.github.io/Two_Tank_Control_Lab/) | Liquid-level control and interacting fluid dynamics |
| [Ventilator Control Lab](https://auralius.github.io/Ventilator_Control_Lab/) | Simulated volume control and pressure constraints |
| [Filter Lab](https://auralius.github.io/Filter_Lab/) | Measurement noise and digital filtering for feedback control |

Try different controllers and gains. Observe how the response changes, and explain **why** it changes. Then carry that understanding into your physical experiment.

## From theory to experiment

**Model → Identify → Discretize → Implement → Test → Evaluate**

Use the course presentation for example hardware, circuit diagrams, measured responses and selected Arduino implementation snippets. The snippets illustrate specific hardware interfaces; they are not complete controller firmware.

Work within the electrical, thermal, mechanical and pressure ratings of your hardware. Guard moving and hot parts, and use appropriately rated pneumatic components with pressure relief. The ventilator laboratory is a simulation for education, not a medical device.

---

**No black boxes. No blind use of libraries.**

**Build it! Test it! Understand why it works!**
