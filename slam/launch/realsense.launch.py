"""Launch the RealSense D435 with stream profiles sized for the Raspberry Pi 5."""

import os

from ament_index_python.packages import get_package_share_directory

from launch import LaunchDescription
from launch.actions import IncludeLaunchDescription
from launch.launch_description_sources import PythonLaunchDescriptionSource


def generate_launch_description():
    # The driver publishes camera_link -> camera_*_optical_frame from the
    # camera's factory calibration; the URDF owns everything up to camera_link.
    realsense_launch = IncludeLaunchDescription(
        PythonLaunchDescriptionSource(
            os.path.join(get_package_share_directory(
                'realsense2_camera'), 'launch', 'rs_launch.py')
        ),
        launch_arguments={
            # Root namespace gives /camera/depth/..., not /camera/camera/depth/...
            'camera_namespace': '/',
            'depth_module.depth_profile': '424x240x15',
            'rgb_camera.color_profile': '640x480x15',
        }.items()
    )

    return LaunchDescription([realsense_launch])
