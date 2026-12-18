# lidar.Dockerfile

# Use the kobuki bringup image as base to get kobuki_description and related packages
FROM crl/kobuki:humble as base

# Set up the workspace directory
WORKDIR /ros2_ws

#  NOTE: NAH, ROS2 base image already has git and python3-rosdep
# Install git and other dependencies -
# RUN apt-get update && apt-get install -y \
#    git \
#    python3-rosdep \
#    && rm -rf /var/lib/apt/lists/*
# Initialize rosdep
#RUN rosdep init && rosdep update

RUN apt-get update && \
  apt-get install -y software-properties-common && \
  add-apt-repository universe && \
  apt-get install -y ros-humble-rmw-zenoh-cpp && \
  apt-get install -y ros-humble-xacro && \
  apt-get install -y ros-humble-joint-state-publisher && \
  apt-get install -y ros-humble-robot-state-publisher && \
  apt-get install -y ros-humble-foxglove-bridge && \
  apt-get install -y ros-humble-slam-toolbox && \
  apt-get install -y ros-humble-teleop-twist-joy && \
  apt-get install -y ros-humble-joy && \
  apt-get install -y ros-humble-nav2-bringup && \
  rm -rf /var/lib/apt/lists/*

# Clone the Slamtec Lidar ROS2 driver into the src directory
RUN mkdir -p src && \
  git clone https://github.com/slamtec/sllidar_ros2.git src/sllidar_ros2

# RealSense D435 driver. diagnostic-updater is listed explicitly to upgrade the
# base image's copy: the driver links libdiagnostic_updater.so, which the older
# version does not ship, and apt does not upgrade it on its own.
# image-transport-plugins makes the driver also publish compressed images.
RUN apt-get update && \
  apt-get install -y \
    ros-humble-diagnostic-updater \
    ros-humble-image-transport-plugins \
    ros-humble-realsense2-camera \
    ros-humble-realsense2-description && \
  rm -rf /var/lib/apt/lists/*

# Copy packages into the workspace
COPY launch_agent_interfaces src/launch_agent_interfaces
COPY slam src/slam

# Install dependencies for the cloned package
RUN /bin/bash -c "source /opt/ros/humble/setup.bash && \
  source /kobuki/install/setup.bash && \
  rosdep install -i --from-path src --rosdistro humble -y"

# Build the workspace
RUN /bin/bash -c "source /opt/ros/humble/setup.bash && \
  source /kobuki/install/setup.bash && \
  colcon build --symlink-install"

# Set the entrypoint to source the workspace and run the node
CMD ["/bin/bash", "-c", ". /opt/ros/humble/setup.sh && . /kobuki/install/setup.bash && . ./install/setup.bash && ros2 launch slam lidar_bringup.launch.py"]